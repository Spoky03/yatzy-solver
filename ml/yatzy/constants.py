from __future__ import annotations

CATEGORIES = [
    "ones",
    "twos",
    "threes",
    "fours",
    "fives",
    "sixes",
    "onePair",
    "twoPairs",
    "threeOfAKind",
    "fourOfAKind",
    "smallStraight",
    "largeStraight",
    "fullHouse",
    "yatzy",
    "chance",
]

UPPER = CATEGORIES[:6]
LOWER = CATEGORIES[6:]
NUM_CATEGORIES = len(CATEGORIES)
NUM_KEEP_MASKS = 32
NUM_ACTIONS = NUM_KEEP_MASKS + NUM_CATEGORIES
SCORE_ACTION_OFFSET = NUM_KEEP_MASKS
UPPER_BONUS_THRESHOLD = 63
UPPER_BONUS_POINTS = 35
