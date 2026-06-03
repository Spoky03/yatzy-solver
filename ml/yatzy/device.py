"""GPU / device selection for training and inference."""

from __future__ import annotations

import torch


def resolve_device(requested: str = "cuda") -> torch.device:
    """
    Pick compute device.

    - cuda / gpu: first NVIDIA GPU (raises if unavailable)
    - cpu: CPU only
    - auto: CUDA if available, else CPU
    """
    key = requested.lower().strip()
    if key in ("cuda", "gpu"):
        if not torch.cuda.is_available():
            raise RuntimeError(
                "CUDA requested but not available. Install a CUDA build of PyTorch, e.g.\n"
                "  pip install torch --index-url https://download.pytorch.org/whl/cu130"
            )
        return torch.device("cuda")
    if key == "cpu":
        return torch.device("cpu")
    if key == "auto":
        return torch.device("cuda" if torch.cuda.is_available() else "cpu")
    return torch.device(requested)


def describe_device(device: torch.device) -> str:
    if device.type == "cuda":
        idx = device.index if device.index is not None else torch.cuda.current_device()
        name = torch.cuda.get_device_name(idx)
        props = torch.cuda.get_device_properties(idx)
        mem_gb = props.total_memory / (1024**3)
        return f"cuda:{idx} ({name}, {mem_gb:.1f} GB)"
    return "cpu"


def default_batch_size(device: torch.device, requested: int | None) -> int:
    if requested is not None:
        return requested
    return 2048 if device.type == "cuda" else 256
