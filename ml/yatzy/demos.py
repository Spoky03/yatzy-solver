"""Collect expert demonstration trajectories (TS solver export or Python fallback)."""

from __future__ import annotations

import random
import struct
import subprocess
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

import numpy as np
from tqdm import tqdm

from .actions import action_to_index, valid_action_mask
from .constants import NUM_ACTIONS
from .env import YatzyEnv
from .expert import expert_action
from .features import OBS_DIM, encode_obs

ML_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = Path(__file__).resolve().parents[2]


def resolve_demo_cache(cache_path: Path) -> Path:
    """
    Resolve demo file path for train.py (cwd is usually ml/).

    TS export runs from repo root; a relative path like data/demos.bin may
    land in REPO_ROOT/data/ instead of ML_ROOT/data/. We check both.
    """
    if cache_path.is_absolute():
        candidates = [cache_path]
    else:
        candidates = [
            (Path.cwd() / cache_path).resolve(),
            (ML_ROOT / cache_path).resolve(),
            (REPO_ROOT / cache_path).resolve(),
        ]
    for p in candidates:
        if p.exists():
            return p
    return candidates[0]


def _collect_steps(n_steps: int, seed: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    rng = random.Random(seed)
    env = YatzyEnv()
    env.reset(seed=seed)

    obs_buf: list[np.ndarray] = []
    act_buf: list[int] = []
    mask_buf: list[np.ndarray] = []

    while len(obs_buf) < n_steps:
        dice = list(env._dice)
        rn = env._roll_number
        sc = env.scorecard
        obs_buf.append(encode_obs(dice, rn, sc))
        mask_buf.append(valid_action_mask(dice, rn, sc))
        kind, val = expert_action(dice, rn, sc)
        act_buf.append(action_to_index(kind, val))
        env.step(act_buf[-1])
        if len(env.scorecard) >= 15:
            env.reset(seed=rng.randint(0, 10_000_000))

    return (
        np.stack(obs_buf),
        np.array(act_buf, dtype=np.int64),
        np.stack(mask_buf),
    )


def collect_demonstrations(
    n_steps: int,
    seed: int = 0,
    workers: int = 1,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    if workers <= 1:
        return _collect_steps(n_steps, seed)

    chunk = max(50, (n_steps + workers - 1) // workers)
    tasks = []
    left = n_steps
    w = 0
    while left > 0:
        take = min(chunk, left)
        tasks.append((take, seed + w * 17_001))
        left -= take
        w += 1

    obs_parts: list[np.ndarray] = []
    act_parts: list[np.ndarray] = []
    mask_parts: list[np.ndarray] = []

    with ProcessPoolExecutor(max_workers=workers) as pool:
        futures = [pool.submit(_collect_steps, n, s) for n, s in tasks]
        for fut in tqdm(as_completed(futures), total=len(futures), desc="Collect expert demos"):
            o, a, m = fut.result()
            obs_parts.append(o)
            act_parts.append(a)
            mask_parts.append(m)

    obs = np.concatenate(obs_parts)[:n_steps]
    actions = np.concatenate(act_parts)[:n_steps]
    masks = np.concatenate(mask_parts)[:n_steps]
    return obs, actions, masks


def save_demos(
    path: Path,
    obs: np.ndarray,
    actions: np.ndarray,
    masks: np.ndarray,
) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(path, obs=obs, actions=actions, masks=masks)


def load_demos(path: Path) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    if path.suffix == ".bin":
        return load_demos_bin(path)
    data = np.load(path)
    return data["obs"], data["actions"], data["masks"]


def load_demos_bin(path: Path) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    raw = path.read_bytes()
    magic, n_steps, obs_dim = struct.unpack_from("<4sII", raw, 0)
    if magic != b"YDMO" or obs_dim != OBS_DIM:
        raise ValueError(f"Invalid demo file: {path}")
    off = 12
    obs_size = n_steps * obs_dim * 4
    act_size = n_steps * 4
    mask_size = n_steps * NUM_ACTIONS
    obs = np.frombuffer(raw, dtype=np.float32, count=n_steps * obs_dim, offset=off).reshape(
        n_steps, obs_dim
    )
    off += obs_size
    actions = np.frombuffer(raw, dtype=np.int32, count=n_steps, offset=off)
    off += act_size
    masks = np.frombuffer(raw, dtype=np.uint8, count=n_steps * NUM_ACTIONS, offset=off).astype(
        bool
    )
    masks = masks.reshape(n_steps, NUM_ACTIONS)
    return obs.copy(), actions.astype(np.int64), masks


def export_demos_via_ts(
    n_steps: int,
    out_path: Path,
    repo_root: Path | None = None,
) -> Path:
    root = repo_root or REPO_ROOT
    out_abs = out_path if out_path.is_absolute() else (ML_ROOT / out_path).resolve()
    out_abs.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["npm", "run", "export:ml-demos", "--", str(n_steps), str(out_abs)],
        cwd=root,
        check=True,
    )
    return out_abs


def collect_demonstrations_ts(
    n_steps: int,
    cache_path: Path,
    repo_root: Path | None = None,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    out_abs = (
        cache_path
        if cache_path.is_absolute()
        else (ML_ROOT / cache_path).resolve()
    )
    if not out_abs.exists():
        existing = resolve_demo_cache(cache_path)
        if existing.exists():
            out_abs = existing
        else:
            out_abs = export_demos_via_ts(n_steps, out_abs, repo_root)
    return load_demos_bin(out_abs)
