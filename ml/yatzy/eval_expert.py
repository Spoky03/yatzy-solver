"""Fast expert evaluation via the TypeScript solver (Node)."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
TS_SCRIPT = REPO_ROOT / "scripts" / "play-expert-games.ts"


def _parse_json_output(stdout: str) -> dict:
    """npm run prefixes banners; tsx-only output is a single JSON line."""
    for line in reversed(stdout.strip().splitlines()):
        line = line.strip()
        if line.startswith("{"):
            return json.loads(line)
    raise ValueError(f"No JSON line in subprocess output:\n{stdout[:500]}")


def play_expert_games_ts(games: int, seed: int = 0) -> tuple[list[int], float, float]:
    result = subprocess.run(
        ["npx", "tsx", str(TS_SCRIPT), str(games), str(seed)],
        cwd=REPO_ROOT,
        check=True,
        capture_output=True,
        text=True,
    )
    if result.stderr.strip():
        # tsx may warn on stderr; only fail on real errors when returncode != 0
        pass
    data = _parse_json_output(result.stdout)
    scores = [int(s) for s in data["scores"]]
    return scores, float(data["mean"]), float(data["std"])
