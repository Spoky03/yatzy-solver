import {
  DEFAULT_RULES,
  RULE_PRESETS,
  rulesEqual,
  type YatzyRules,
} from './rules'
import type { Category } from './types'
import { EXPECTED_FUTURES_BY_GAME_TYPE } from './expected-futures.generated'

export type { ExpectedFuturesTable } from './expected-futures.generated'
export { EXPECTED_FUTURES_BY_GAME_TYPE }

/** Resolve preset id for a rules object (custom rules map to nearest preset). */
export function resolveGameTypeId(rules: YatzyRules): string {
  for (const [id, preset] of Object.entries(RULE_PRESETS)) {
    if (rulesEqual(rules, preset.rules)) return id
  }
  if (!rules.includeOnePair && !rules.includeTwoPairs) {
    return rules.upperBonusPoints >= 50 ? 'nordic50' : 'noPairs35'
  }
  return rules.upperBonusPoints >= 50 ? 'bonus50' : 'standard'
}

/** Expected score in category on a fresh 3-roll turn (opportunity-cost baseline). */
export function getExpectedFuture(category: Category, rules: YatzyRules): number {
  const gameTypeId = resolveGameTypeId(rules)
  const table = EXPECTED_FUTURES_BY_GAME_TYPE[gameTypeId]
  const v = table?.[category]
  if (v !== undefined) return v
  const fallback = EXPECTED_FUTURES_BY_GAME_TYPE.standard?.[category]
  return fallback ?? 0
}

/** @deprecated Use getExpectedFuture(category, DEFAULT_RULES) */
export function expectedFuturesForRules(
  rules: YatzyRules = DEFAULT_RULES,
): Partial<Record<Category, number>> {
  const id = resolveGameTypeId(rules)
  return EXPECTED_FUTURES_BY_GAME_TYPE[id] ?? EXPECTED_FUTURES_BY_GAME_TYPE.standard ?? {}
}
