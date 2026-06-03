from __future__ import annotations

import random

import gymnasium as gym
import numpy as np
from gymnasium import spaces

from .actions import (
    action_keep_mask,
    action_score_category,
    action_to_index,
    valid_action_mask,
)
from .constants import CATEGORIES, NUM_ACTIONS
from .expert import roll_dice
from .features import OBS_DIM, encode_obs
from .scoring import grand_total, score_category


class YatzyEnv(gym.Env):
    """Single-player Yatzy (13 turns, 3 rolls per turn)."""

    metadata = {"render_modes": []}

    def __init__(self) -> None:
        super().__init__()
        self.observation_space = spaces.Box(
            low=0.0, high=1.0, shape=(OBS_DIM,), dtype=np.float32
        )
        self.action_space = spaces.Discrete(NUM_ACTIONS)
        self._dice: list[int] = []
        self._roll_number = 1
        self._scorecard: dict[str, int] = {}

    def reset(
        self, *, seed: int | None = None, options: dict | None = None
    ) -> tuple[np.ndarray, dict]:
        super().reset(seed=seed)
        if seed is not None:
            random.seed(seed)
        self._scorecard = {}
        self._roll_number = 1
        self._dice = roll_dice()
        return self._obs(), self._info()

    def step(self, action: int) -> tuple[np.ndarray, float, bool, bool, dict]:
        mask = valid_action_mask(self._dice, self._roll_number, self._scorecard)
        if not mask[action]:
            return self._obs(), -5.0, False, False, self._info(invalid=True)

        reward = 0.0
        terminated = False

        if action < 32:
            keep = action_keep_mask(action)
            self._dice = [
                self._dice[i] if keep[i] else random.randint(1, 6)
                for i in range(5)
            ]
            self._roll_number = min(3, self._roll_number + 1)
            if self._roll_number >= 3:
                reward -= 0.1
        else:
            cat = action_score_category(action)
            sc = score_category(self._dice, cat)
            self._scorecard[cat] = sc
            reward += sc / 50.0

            if len(self._scorecard) >= len(CATEGORIES):
                terminated = True
                reward += grand_total(self._scorecard) / 300.0
            else:
                self._roll_number = 1
                self._dice = roll_dice()

        return self._obs(), reward, terminated, False, self._info()

    def _obs(self) -> np.ndarray:
        return encode_obs(self._dice, self._roll_number, self._scorecard)

    def _info(self, **extra) -> dict:
        return {
            "dice": list(self._dice),
            "roll_number": self._roll_number,
            "scorecard": dict(self._scorecard),
            "valid_mask": valid_action_mask(
                self._dice, self._roll_number, self._scorecard
            ),
            **extra,
        }

    @property
    def scorecard(self) -> dict[str, int]:
        return dict(self._scorecard)
