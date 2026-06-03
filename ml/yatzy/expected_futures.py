"""Per-game-type expected category scores (generated data + lookup)."""

from __future__ import annotations

from .expected_futures_data import EXPECTED_FUTURES_BY_GAME_TYPE
from .rules import DEFAULT_RULES, RULE_PRESETS, rules_equal


def resolve_game_type_id(rules: dict | None = None) -> str:
    r = rules or DEFAULT_RULES
    for gid, preset in RULE_PRESETS.items():
        if rules_equal(r, preset):
            return gid
    if not r.get("includeOnePair") and not r.get("includeTwoPairs"):
        return "nordic50" if r.get("upperBonusPoints", 35) >= 50 else "noPairs35"
    return "bonus50" if r.get("upperBonusPoints", 35) >= 50 else "standard"


def get_expected_future(category: str, rules: dict | None = None) -> float:
    gid = resolve_game_type_id(rules)
    table = EXPECTED_FUTURES_BY_GAME_TYPE.get(gid, {})
    if category in table:
        return table[category]
    return EXPECTED_FUTURES_BY_GAME_TYPE.get("standard", {}).get(category, 0.0)
