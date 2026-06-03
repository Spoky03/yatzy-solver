"""
Expert policy (surplus-based + multiset DP), ported from the TypeScript solver.
Used for imitation labels and evaluation baseline.
"""

from __future__ import annotations

import random
from functools import lru_cache

from .constants import UPPER, UPPER_BONUS_THRESHOLD
from .expected_futures import get_expected_future, resolve_game_type_id
from .rules import DEFAULT_RULES, RULE_PRESETS, get_all_categories
from .scoring import score_category

Counts = tuple[int, int, int, int, int, int]


def dice_to_counts(dice: list[int]) -> Counts:
    c = [0, 0, 0, 0, 0, 0]
    for d in dice:
        c[d - 1] += 1
    return tuple(c)


def counts_to_dice(c: Counts) -> list[int]:
    out: list[int] = []
    for i in range(6):
        out.extend([i + 1] * c[i])
    return out


def _add(a: Counts, b: Counts) -> Counts:
    return tuple(a[i] + b[i] for i in range(6))


def _sub(a: Counts, b: Counts) -> Counts:
    return tuple(a[i] - b[i] for i in range(6))


def _total(c: Counts) -> int:
    return sum(c)


FACT = [1, 1, 2, 6, 24, 120]
ROLL_DISTS: list[list[Counts]] = []


def _enumerate_distributions(n: int) -> list[Counts]:
    out: list[Counts] = []
    cur = [0, 0, 0, 0, 0, 0]

    def rec(face: int, left: int) -> None:
        if face == 5:
            cur[5] = left
            out.append(tuple(cur))
            return
        for k in range(left + 1):
            cur[face] = k
            rec(face + 1, left - k)

    rec(0, n)
    return out


def _init_dists() -> None:
    global ROLL_DISTS
    if ROLL_DISTS:
        return
    ROLL_DISTS = [_enumerate_distributions(n) for n in range(6)]


def _prob(dist: Counts, n: int) -> float:
    if n == 0:
        return 1.0
    denom = 1
    for k in dist:
        denom *= FACT[k]
    return FACT[n] / denom * (6**-n)


def _all_sub_multisets(c: Counts) -> list[Counts]:
    out: list[Counts] = []
    cur = [0, 0, 0, 0, 0, 0]

    def rec(face: int) -> None:
        if face == 6:
            out.append(tuple(cur))
            return
        for k in range(c[face] + 1):
            cur[face] = k
            rec(face + 1)

    rec(0)
    return out


def _best_category_value(
    dice: list[int],
    scorecard: dict[str, int],
    rules: dict,
) -> tuple[str, int, float] | None:
    open_cats = [c for c in get_all_categories(rules) if c not in scorecard]
    if not open_cats:
        return None
    upper_total = sum(scorecard.get(c, 0) for c in UPPER)
    threshold = rules.get("upperBonusThreshold", UPPER_BONUS_THRESHOLD)
    bonus_pts = rules.get("upperBonusPoints", 35)
    bonus_scale = bonus_pts / 35
    bonus_clinch = 28 * bonus_scale
    on_track_scale = 0.5 * bonus_scale

    best: tuple[str, int, float] | None = None

    for cat in open_cats:
        sc = score_category(dice, cat)
        val = sc - get_expected_future(cat, rules)
        if cat in UPPER and sc > 0:
            potential = upper_total + sc
            if potential < threshold:
                val += max(0, (18 - (threshold - potential)) * on_track_scale)
            if sc >= (UPPER.index(cat) + 1) * 3:
                val += 5 * bonus_scale
            new_total = upper_total + sc
            if new_total >= threshold and upper_total < threshold:
                val += bonus_clinch
        if not best or val > best[2]:
            best = (cat, sc, val)
    return best


def _scorecard_sig(scorecard: dict[str, int], game_type_id: str) -> tuple[int, ...]:
    rules = RULE_PRESETS[game_type_id]
    return tuple(scorecard.get(c, -1) for c in get_all_categories(rules))


def _scorecard_from_sig(sig: tuple[int, ...], game_type_id: str) -> dict[str, int]:
    rules = RULE_PRESETS[game_type_id]
    cats = get_all_categories(rules)
    return {cats[i]: sig[i] for i in range(len(cats)) if sig[i] >= 0}


@lru_cache(maxsize=300_000)
def _max_ev(
    counts: Counts,
    rerolls_left: int,
    sc_sig: tuple[int, ...],
    game_type_id: str,
) -> tuple[float, Counts]:
    rules = RULE_PRESETS[game_type_id]
    scorecard = _scorecard_from_sig(sc_sig, game_type_id)
    if rerolls_left == 0:
        dice = counts_to_dice(counts)
        sc = _best_category_value(dice, scorecard, rules)
        return (sc[2] if sc else 0.0, (0, 0, 0, 0, 0, 0))

    best_val = -1e9
    best_keep: Counts = (0, 0, 0, 0, 0, 0)
    for keep in _all_sub_multisets(counts):
        reroll_n = _total(_sub(counts, keep))
        ev = 0.0
        for roll in ROLL_DISTS[reroll_n]:
            after = _add(keep, roll)
            p = _prob(roll, reroll_n)
            if rerolls_left == 1:
                dice = counts_to_dice(after)
                sc = _best_category_value(dice, scorecard, rules)
                ev += p * (sc[2] if sc else 0.0)
            else:
                ev += p * _max_ev(after, rerolls_left - 1, sc_sig, game_type_id)[0]
        if ev > best_val:
            best_val = ev
            best_keep = keep
    return best_val, best_keep


def _mask_from_keep(dice: list[int], keep: Counts) -> list[bool]:
    rem = list(keep)
    mask = []
    for d in dice:
        i = d - 1
        if rem[i] > 0:
            rem[i] -= 1
            mask.append(True)
        else:
            mask.append(False)
    return mask


def expert_action(
    dice: list[int],
    roll_number: int,
    scorecard: dict[str, int],
    rules: dict | None = None,
) -> tuple[str, int | list[bool]]:
    """
    Returns ('score', category_index) or ('keep', mask_index 0..31).
    category index is into get_all_categories(rules), not full CATEGORIES.
    """
    r = rules or DEFAULT_RULES
    cats = get_all_categories(r)
    game_type_id = resolve_game_type_id(r)
    _init_dists()
    rerolls_left = 3 - roll_number
    if rerolls_left <= 0:
        best = _best_category_value(dice, scorecard, r)
        if not best:
            return ("score", 0)
        return ("score", cats.index(best[0]))

    counts = dice_to_counts(dice)
    sig = _scorecard_sig(scorecard, game_type_id)
    _, keep = _max_ev(counts, rerolls_left, sig, game_type_id)
    mask = _mask_from_keep(dice, keep)
    reroll_count = sum(1 for k in mask if not k)
    if reroll_count == 0:
        best = _best_category_value(dice, scorecard, r)
        return ("score", cats.index(best[0]) if best else 0)

    mask_idx = sum((1 if mask[i] else 0) << i for i in range(5))
    return ("keep", mask_idx)


def roll_dice() -> list[int]:
    return [random.randint(1, 6) for _ in range(5)]
