from __future__ import annotations

import numpy as np

from .constants import CATEGORIES, NUM_CATEGORIES, UPPER_BONUS_THRESHOLD
from .scoring import upper_total

OBS_DIM = 6 + 3 + NUM_CATEGORIES + NUM_CATEGORIES + 4  # 43


def encode_obs(
    dice: list[int],
    roll_number: int,
    scorecard: dict[str, int],
) -> np.ndarray:
    counts = np.zeros(6, dtype=np.float32)
    for d in dice:
        counts[d - 1] += 1
    counts /= 5.0

    roll_oh = np.zeros(3, dtype=np.float32)
    roll_oh[roll_number - 1] = 1.0

    filled = np.zeros(NUM_CATEGORIES, dtype=np.float32)
    scores = np.zeros(NUM_CATEGORIES, dtype=np.float32)
    for i, cat in enumerate(CATEGORIES):
        if cat in scorecard:
            filled[i] = 1.0
            scores[i] = scorecard[cat] / 50.0

    upper = upper_total(scorecard)
    meta = np.array(
        [
            upper / UPPER_BONUS_THRESHOLD,
            len(scorecard) / NUM_CATEGORIES,
            (NUM_CATEGORIES - len(scorecard)) / NUM_CATEGORIES,
            1.0 if upper >= UPPER_BONUS_THRESHOLD else 0.0,
        ],
        dtype=np.float32,
    )

    return np.concatenate([counts, roll_oh, filled, scores, meta])
