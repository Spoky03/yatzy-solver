#!/usr/bin/env python3
"""
Train Yatzy policy via behavioral cloning (expert) + optional REINFORCE fine-tune.

Inspired by Yahtzee/Yatzy RL work (A2C in yahtzotron, DQN in Stanford AA228 reports).
We start with imitation from our exact solver for stable learning, then optional RL.

Usage:
  cd ml && pip install -r requirements.txt
  python train.py --demos 50000 --epochs 20
  python train.py --rl-episodes 2000  # after BC
"""

from __future__ import annotations

import argparse
import random
from pathlib import Path

import numpy as np
import torch
from torch.amp import GradScaler, autocast
from torch.utils.data import DataLoader, TensorDataset
from tqdm import tqdm

from yatzy.device import default_batch_size, describe_device, resolve_device
from yatzy.demos import (
    ML_ROOT,
    collect_demonstrations,
    collect_demonstrations_ts,
    load_demos,
    resolve_demo_cache,
    save_demos,
)
from yatzy.env import YatzyEnv
from yatzy.model import YatzyPolicy, masked_cross_entropy
from yatzy.scoring import grand_total


def train_bc(
    model: YatzyPolicy,
    obs: np.ndarray,
    actions: np.ndarray,
    masks: np.ndarray,
    epochs: int,
    batch_size: int,
    lr: float,
    device: torch.device,
    use_amp: bool,
) -> list[float]:
    model.to(device)
    opt = torch.optim.Adam(model.parameters(), lr=lr)
    scaler = GradScaler("cuda", enabled=use_amp)

    obs_t = torch.from_numpy(obs).to(device, non_blocking=True)
    actions_t = torch.from_numpy(actions).to(device, non_blocking=True)
    masks_t = torch.from_numpy(masks).to(device, non_blocking=True)
    ds = TensorDataset(obs_t, actions_t, masks_t)
    loader = DataLoader(
        ds,
        batch_size=batch_size,
        shuffle=True,
        pin_memory=device.type == "cpu",
    )
    losses: list[float] = []

    for epoch in range(epochs):
        model.train()
        total = 0.0
        n = 0
        for x, y, m in loader:
            opt.zero_grad(set_to_none=True)
            with autocast("cuda", enabled=use_amp):
                logits = model(x)
                loss = masked_cross_entropy(logits, y, m)
            scaler.scale(loss).backward()
            scaler.step(opt)
            scaler.update()
            total += loss.item() * len(x)
            n += len(x)
        avg = total / n
        losses.append(avg)
        acc = evaluate_accuracy(model, obs_t, actions_t, masks_t, device)
        print(f"Epoch {epoch + 1}/{epochs}  loss={avg:.4f}  train_acc={acc:.3f}")

    return losses


def evaluate_accuracy(
    model: YatzyPolicy,
    obs: torch.Tensor,
    actions: torch.Tensor,
    masks: torch.Tensor,
    device: torch.device,
) -> float:
    model.eval()
    correct = 0
    n = len(obs)
    with torch.no_grad():
        for i in range(0, n, 4096):
            x = obs[i : i + 4096]
            m = masks[i : i + 4096]
            y = actions[i : i + 4096]
            with autocast("cuda", enabled=device.type == "cuda"):
                logits = model(x).float()
            logits = logits.masked_fill(~m, -1e4)
            pred = logits.argmax(dim=1)
            correct += (pred == y).sum().item()
    return correct / n


def train_rl(
    model: YatzyPolicy,
    episodes: int,
    lr: float,
    device: torch.device,
) -> None:
    """REINFORCE fine-tuning with episode reward = final score."""
    opt = torch.optim.Adam(model.parameters(), lr=lr)
    baseline = 200.0

    for ep in tqdm(range(episodes), desc="RL fine-tune"):
        env = YatzyEnv()
        obs, _ = env.reset()
        log_probs: list[torch.Tensor] = []
        rewards: list[float] = []

        while True:
            info = env._info()
            mask = info["valid_mask"]
            x = torch.from_numpy(obs).float().to(device)
            logits = model(x.unsqueeze(0))[0]
            logits_np = logits.detach().cpu().numpy()
            logits_np[~mask] = -1e9
            probs = torch.softmax(logits, dim=-1)
            dist = torch.distributions.Categorical(probs=probs)
            action = dist.sample()
            log_probs.append(dist.log_prob(action))

            obs, step_r, terminated, _, _ = env.step(int(action.item()))
            rewards.append(step_r)

            if terminated:
                break

        total = grand_total(env.scorecard)
        returns = [0.0] * len(rewards)
        G = total / 300.0
        for t in reversed(range(len(rewards))):
            G += rewards[t]
            returns[t] = G

        returns_t = torch.tensor(returns, dtype=torch.float32, device=device)
        adv = returns_t - baseline
        baseline = 0.95 * baseline + 0.05 * returns_t.mean().item()

        loss = torch.tensor(0.0, device=device)
        for lp, a in zip(log_probs, adv):
            loss -= lp * a
        opt.zero_grad()
        loss.backward()
        opt.step()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--demos", type=int, default=30_000)
    parser.add_argument("--epochs", type=int, default=15)
    parser.add_argument(
        "--batch-size",
        type=int,
        default=None,
        help="Default 2048 on GPU, 256 on CPU",
    )
    parser.add_argument(
        "--device",
        type=str,
        default="cuda",
        choices=("cuda", "cpu", "auto"),
        help="Training device (default: cuda / GPU)",
    )
    parser.add_argument(
        "--no-amp",
        action="store_true",
        help="Disable mixed-precision on GPU",
    )
    parser.add_argument("--lr", type=float, default=1e-3)
    parser.add_argument("--rl-episodes", type=int, default=0)
    parser.add_argument("--out", type=str, default="checkpoints/policy.pt")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument(
        "--demos-cache",
        type=str,
        default="",
        help="Load/save demos (.bin from TS or .npz from Python)",
    )
    parser.add_argument(
        "--demos-source",
        choices=("ts", "python"),
        default="ts",
        help="ts = fast Node solver export (default), python = slow in-process expert",
    )
    args = parser.parse_args()

    torch.manual_seed(args.seed)
    np.random.seed(args.seed)

    device = resolve_device(args.device)
    batch_size = default_batch_size(device, args.batch_size)
    use_amp = device.type == "cuda" and not args.no_amp
    print(f"Device: {describe_device(device)}  batch_size={batch_size}  amp={use_amp}")
    if device.type == "cuda":
        torch.backends.cudnn.benchmark = True

    cache_arg = Path(args.demos_cache) if args.demos_cache else None
    cache = resolve_demo_cache(cache_arg) if cache_arg else None
    if cache and cache.exists():
        print(f"Loading demonstrations from {cache}...")
        obs, actions, masks = load_demos(cache)
    elif args.demos_source == "ts":
        ts_cache = cache_arg or ML_ROOT / "data" / "demos.bin"
        if not resolve_demo_cache(ts_cache).exists():
            print(f"Exporting {args.demos} expert steps via TypeScript solver...")
        obs, actions, masks = collect_demonstrations_ts(args.demos, ts_cache)
    else:
        print(f"Collecting {args.demos} expert steps ({args.workers} workers)...")
        obs, actions, masks = collect_demonstrations(
            args.demos, seed=args.seed, workers=args.workers
        )
        if cache_arg:
            save_demos(resolve_demo_cache(cache_arg), obs, actions, masks)
            print(f"Saved demos to {cache_arg}")

    model = YatzyPolicy()
    print("Training behavioral cloning...")
    train_bc(
        model,
        obs,
        actions,
        masks,
        args.epochs,
        batch_size,
        args.lr,
        device,
        use_amp,
    )

    if args.rl_episodes > 0:
        model.to(device)
        print("REINFORCE fine-tuning...")
        train_rl(model, args.rl_episodes, lr=args.lr * 0.3, device=device)

    out = Path(args.out)
    model.cpu()
    model.save(out)
    print(f"Saved model to {out}")


if __name__ == "__main__":
    main()
