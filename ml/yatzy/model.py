from __future__ import annotations

from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

from .actions import valid_action_mask
from .constants import NUM_ACTIONS
from .device import resolve_device
from .features import OBS_DIM


class YatzyPolicy(nn.Module):
    """
    MLP policy (similar to DQN/Yahtzee Stanford setup: 2x128 ReLU).
    Outputs logits over 47 actions (32 keep masks + 15 score categories).
    """

    def __init__(self, hidden: int = 128) -> None:
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(OBS_DIM, hidden),
            nn.ReLU(),
            nn.Linear(hidden, hidden),
            nn.ReLU(),
            nn.Linear(hidden, NUM_ACTIONS),
        )

    def forward(self, obs: torch.Tensor) -> torch.Tensor:
        return self.net(obs)

    def act(
        self,
        obs: np.ndarray,
        dice: list[int],
        roll_number: int,
        scorecard: dict[str, int],
        deterministic: bool = True,
        device: torch.device | str | None = None,
    ) -> int:
        self.eval()
        mask = valid_action_mask(dice, roll_number, scorecard)
        dev = (
            resolve_device(device)
            if isinstance(device, str)
            else (device or next(self.parameters()).device)
        )
        mask_t = torch.from_numpy(mask).to(dev)
        with torch.no_grad():
            x = torch.from_numpy(obs).float().unsqueeze(0).to(dev)
            logits = self.forward(x)[0]
            logits = logits.float().masked_fill(~mask_t, -1e4)
            if deterministic:
                return int(logits.argmax().item())
            probs = torch.softmax(logits, dim=-1).cpu().numpy()
        return int(np.random.choice(NUM_ACTIONS, p=probs))

    def save(self, path: str | Path) -> None:
        path = Path(path)
        path.parent.mkdir(parents=True, exist_ok=True)
        torch.save({"state_dict": self.state_dict(), "obs_dim": OBS_DIM}, path)

    @classmethod
    def load(
        cls,
        path: str | Path,
        hidden: int = 128,
        device: torch.device | str = "cuda",
    ) -> YatzyPolicy:
        dev = resolve_device(device) if isinstance(device, str) else device
        data = torch.load(path, map_location=dev, weights_only=True)
        model = cls(hidden=hidden)
        model.load_state_dict(data["state_dict"])
        model.to(dev)
        return model


def masked_cross_entropy(
    logits: torch.Tensor, actions: torch.Tensor, masks: torch.Tensor
) -> torch.Tensor:
    """Cross-entropy with invalid action masking."""
    logits = logits.clone()
    logits = logits.float()
    logits[~masks] = -1e4
    return F.cross_entropy(logits, actions)
