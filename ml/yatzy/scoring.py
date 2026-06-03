from __future__ import annotations

from collections import Counter

from .constants import CATEGORIES


def score_category(dice: list[int], category: str) -> int:
    c = Counter(dice)

    if category == "ones":
        return sum(d for d in dice if d == 1)
    if category == "twos":
        return sum(d for d in dice if d == 2)
    if category == "threes":
        return sum(d for d in dice if d == 3)
    if category == "fours":
        return sum(d for d in dice if d == 4)
    if category == "fives":
        return sum(d for d in dice if d == 5)
    if category == "sixes":
        return sum(d for d in dice if d == 6)

    if category == "onePair":
        return max((f * 2 for f, n in c.items() if n >= 2), default=0)

    if category == "twoPairs":
        pairs = sorted((f * 2 for f, n in c.items() if n >= 2), reverse=True)
        return pairs[0] + pairs[1] if len(pairs) >= 2 else 0

    if category == "threeOfAKind":
        return max((f * 3 for f, n in c.items() if n >= 3), default=0)

    if category == "fourOfAKind":
        return max((f * 4 for f, n in c.items() if n >= 4), default=0)

    if category == "smallStraight":
        return 30 if _has_straight(dice, 4) else 0

    if category == "largeStraight":
        return 40 if _has_straight(dice, 5) else 0

    if category == "fullHouse":
        vals = sorted(c.values())
        return sum(dice) if vals == [2, 3] else 0

    if category == "yatzy":
        return 50 if len(c) == 1 else 0

    if category == "chance":
        return sum(dice)

    return 0


def _has_straight(dice: list[int], length: int) -> bool:
    unique = sorted(set(dice))
    if len(unique) < length:
        return False
    for start in range(1, 7 - length + 1):
        seq = list(range(start, start + length))
        if all(v in unique for v in seq):
            return True
    return False


def upper_total(scorecard: dict[str, int]) -> int:
    return sum(scorecard.get(c, 0) for c in CATEGORIES[:6])


def grand_total(scorecard: dict[str, int]) -> int:
    base = sum(scorecard.values())
    if all(c in scorecard for c in CATEGORIES[:6]):
        if upper_total(scorecard) >= 63:
            base += 35
    return base
