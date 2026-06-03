# Yatzy ML

Machine learning policy for Yatzy, trained in Python and comparable to the TypeScript exact solver.

## Approach

Research on Yahtzee/Yatzy ([yahtzotron](https://github.com/dionhaefner/yahtzotron) A2C, [Stanford AA228](https://web.stanford.edu/class/aa228/reports/2018/final75.pdf) DQN, [2025 arXiv](https://arxiv.org/abs/2601.00007) PPO/A2C) shows:

- **A2C self-play** reaches ~240–255 pts (near optimal DP ~254).
- **DQN + invalid-action masking** works with ~128-dim state and 2×128 MLP.
- **Imitation from a strong expert** converges faster than pure RL from scratch.

This implementation uses:

1. **Behavioral cloning** on trajectories from our surplus-based DP expert (same logic as `src/lib/yatzy/solver.ts`).
2. Optional **REINFORCE** fine-tuning on final game score.

### Action space (47 actions)

| Actions | Description |
|---------|-------------|
| 0–31 | Keep mask for reroll (which dice to hold) |
| 32–46 | Score in category (ones … chance) |

Invalid actions are masked (used categories, etc.).

### State (43 features)

- Dice histogram (6)
- Roll number one-hot (3)
- Category filled flags + normalized scores (30)
- Upper progress, turns left, bonus proximity (4)

## Setup

```bash
cd ml
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Requires **Python 3.10+** and PyTorch with CUDA for GPU training.

```bash
# NVIDIA GPU (adjust cu130 to match your driver)
pip install torch --index-url https://download.pytorch.org/whl/cu130
```

Training defaults to **GPU** (`--device cuda`). Demo export still runs on CPU/Node (expert solver); BC and RL use the GPU.

## Train

```bash
# From repo root: export expert trajectories (fast, ~30s for 30k steps)
npm run export:ml-demos -- 30000 ml/data/demos.bin

# Train (defaults to TS export if cache missing)
cd ml
python train.py --device cuda --demos 30000 --epochs 15 --demos-cache data/demos.bin
# CPU only: python train.py --device cpu

# Re-train without re-exporting
python train.py --demos-cache data/demos.bin --epochs 20

# Optional RL fine-tune
python train.py --demos-cache data/demos.bin --epochs 15 --rl-episodes 2000

# Slow fallback (Python expert only)
python train.py --demos-source python --demos 5000 --workers 4
```

Model saved to `checkpoints/policy.pt`.

## Evaluate

```bash
python evaluate.py --games 500 --model checkpoints/policy.pt
```

Expert baseline uses the **TypeScript solver** by default (`--expert-source ts`, ~minutes for 500 games). The old Python expert (`--expert-source python`) is ~60s/game — avoid for large `--games`.

```bash
python evaluate.py --skip-expert --games 500   # ML only
```

## Expected results

| Policy | Typical mean score |
|--------|-------------------|
| Expert (DP + surplus) | ~230–250 |
| ML after BC | ~210–240 (depends on demos/epochs) |
| ML + RL | May improve toward expert |

Yahtzotron reports ~240 with full A2C + millions of steps; our BC+small MLP is a lighter baseline you can extend.

## Next steps

- Export to **ONNX** for in-browser inference
- **A2C** training loop (closer to yahtzotron)
- **Curriculum**: train on 5-category subset first
- Hook `evaluate.py` metrics into the web app UI

## References

- [yahtzotron](https://github.com/dionhaefner/yahtzotron) — A2C, JAX, ~240 avg
- [Learning Yahtzee with A2C](https://dionhaefner.github.io/2021/04/yahtzotron-learning-to-play-yahtzee-with-advantage-actor-critic/)
- [Yahtzee RL (2025)](https://arxiv.org/abs/2601.00007) — PPO/A2C comparison
- [Stanford Yahtzee DQN](https://web.stanford.edu/class/aa228/reports/2018/final75.pdf)
