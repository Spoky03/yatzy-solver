from __future__ import annotations

import numpy as np

from .constants import CATEGORIES, NUM_ACTIONS, NUM_CATEGORIES, NUM_KEEP_MASKS, SCORE_ACTION_OFFSET
from .scoring import score_category


def mask_to_list(mask_idx: int) -> list[bool]:
    return [bool((mask_idx >> i) & 1) for i in range(5)]


def action_keep_mask(action: int) -> list[bool]:
    return mask_to_list(action)


def action_score_category(action: int) -> str:
    return CATEGORIES[action - SCORE_ACTION_OFFSET]


def valid_action_mask(
    dice: list[int],
    roll_number: int,
    scorecard: dict[str, int],
) -> np.ndarray:
    mask = np.zeros(NUM_ACTIONS, dtype=bool)
    open_cats = [c for c in CATEGORIES if c not in scorecard]

    if roll_number < 3:
        for a in range(NUM_KEEP_MASKS):
            mask[a] = True

    for i, cat in enumerate(CATEGORIES):
        if cat in open_cats:
            mask[SCORE_ACTION_OFFSET + i] = True

    return mask


def action_to_index(kind: str, value: int) -> int:
    if kind == "keep":
        return value
    return SCORE_ACTION_OFFSET + value
