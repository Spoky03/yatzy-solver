#!/usr/bin/env python3
"""Compare ML policy vs expert on average game score."""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
import torch
from tqdm import tqdm

from yatzy.actions import action_to_index
from yatzy.device import describe_device, resolve_device
from yatzy.env import YatzyEnv
from yatzy.eval_expert import play_expert_games_ts
from yatzy.expert import expert_action
from yatzy.model import YatzyPolicy
from yatzy.scoring import grand_total


def play_ml_games(
    games: int,
    seed: int,
    model_path: Path,
    device: torch.device,
) -> list[int]:
    env = YatzyEnv()
    model = YatzyPolicy.load(model_path, device=device)
    totals: list[int] = []

    for g in tqdm(range(games), desc="ml"):
        obs, _ = env.reset(seed=seed + g)
        while True:
            info = env._info()
            action = model.act(
                obs,
                info["dice"],
                info["roll_number"],
                info["scorecard"],
                deterministic=True,
                device=device,
            )
            obs, _, terminated, _, _ = env.step(action)
            if terminated:
                totals.append(grand_total(env.scorecard))
                break
    return totals


def play_expert_games_python(games: int, seed: int) -> list[int]:
    env = YatzyEnv()
    totals: list[int] = []

    for g in tqdm(range(games), desc="expert (python, slow)"):
        obs, _ = env.reset(seed=seed + g)
        while True:
            info = env._info()
            kind, val = expert_action(
                info["dice"], info["roll_number"], info["scorecard"]
            )
            action = action_to_index(kind, val)
            obs, _, terminated, _, _ = env.step(action)
            if terminated:
                totals.append(grand_total(env.scorecard))
                break
    return totals


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Evaluate ML vs expert. Expert uses fast TS solver by default.",
    )
    parser.add_argument("--games", type=int, default=500)
    parser.add_argument("--model", type=str, default="checkpoints/policy.pt")
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument(
        "--device",
        type=str,
        default="cuda",
        choices=("cuda", "cpu", "auto"),
    )
    parser.add_argument(
        "--expert-source",
        choices=("ts", "python"),
        default="ts",
        help="ts = Node exact solver (~seconds/game). python = in-process DP (~60s/game).",
    )
    parser.add_argument(
        "--skip-expert",
        action="store_true",
        help="Only evaluate the ML model",
    )
    args = parser.parse_args()

    device = resolve_device(args.device)
    print(f"Device: {describe_device(device)}")

    model_path = Path(args.model)
    expert_scores: list[int] | None = None

    if not args.skip_expert:
        if args.expert_source == "ts":
            print(f"Expert baseline: TypeScript solver ({args.games} games)...")
            expert_scores, mean, std = play_expert_games_ts(args.games, args.seed)
            print(f"Expert: mean={mean:.1f}  std={std:.1f}")
        else:
            print(
                "Expert baseline: Python DP (very slow — prefer --expert-source ts)",
            )
            expert_scores = play_expert_games_python(args.games, args.seed)
            print(
                f"Expert: mean={np.mean(expert_scores):.1f}  "
                f"std={np.std(expert_scores):.1f}",
            )

    if model_path.exists():
        print(f"ML policy: {args.games} games on {device}...")
        ml_scores = play_ml_games(args.games, args.seed, model_path, device)
        print(f"ML:     mean={np.mean(ml_scores):.1f}  std={np.std(ml_scores):.1f}")
        if expert_scores is not None:
            diff = np.mean(ml_scores) - np.mean(expert_scores)
            print(f"Delta ML - Expert: {diff:+.1f} pts")
    else:
        print(f"No model at {model_path}. Run: python train.py")


if __name__ == "__main__":
    main()
