"""Rule presets (mirrors src/lib/yatzy/rules.ts)."""

from __future__ import annotations

from .constants import CATEGORIES

UPPER = CATEGORIES[:6]
LOWER_BASE = CATEGORIES[6:]

RULE_PRESETS: dict[str, dict] = {
    "standard": {
        "upperBonusThreshold": 63,
        "upperBonusPoints": 35,
        "includeOnePair": True,
        "includeTwoPairs": True,
    },
    "bonus50": {
        "upperBonusThreshold": 63,
        "upperBonusPoints": 50,
        "includeOnePair": True,
        "includeTwoPairs": True,
    },
    "nordic50": {
        "upperBonusThreshold": 63,
        "upperBonusPoints": 50,
        "includeOnePair": False,
        "includeTwoPairs": False,
    },
    "noPairs35": {
        "upperBonusThreshold": 63,
        "upperBonusPoints": 35,
        "includeOnePair": False,
        "includeTwoPairs": False,
    },
}

DEFAULT_RULES = RULE_PRESETS["standard"]


def get_lower_categories(rules: dict) -> list[str]:
    out: list[str] = []
    for c in LOWER_BASE:
        if c == "onePair" and not rules.get("includeOnePair", True):
            continue
        if c == "twoPairs" and not rules.get("includeTwoPairs", True):
            continue
        out.append(c)
    return out


def get_all_categories(rules: dict) -> list[str]:
    return list(UPPER) + get_lower_categories(rules)


def rules_equal(a: dict, b: dict) -> bool:
    return (
        a.get("upperBonusThreshold") == b.get("upperBonusThreshold")
        and a.get("upperBonusPoints") == b.get("upperBonusPoints")
        and a.get("includeOnePair") == b.get("includeOnePair")
        and a.get("includeTwoPairs") == b.get("includeTwoPairs")
    )
