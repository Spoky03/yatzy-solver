import type { Category, Scorecard } from './types'

export interface YatzyRules {
  upperBonusThreshold: number
  upperBonusPoints: number
  includeOnePair: boolean
  includeTwoPairs: boolean
}

export const DEFAULT_RULES: YatzyRules = {
  upperBonusThreshold: 63,
  upperBonusPoints: 35,
  includeOnePair: true,
  includeTwoPairs: true,
}

export const RULE_PRESETS: Record<string, { label: string; rules: YatzyRules }> = {
  standard: {
    label: 'Standard (35 bonus, all categories)',
    rules: DEFAULT_RULES,
  },
  bonus50: {
    label: '50 bonus (all categories)',
    rules: {
      upperBonusThreshold: 63,
      upperBonusPoints: 50,
      includeOnePair: true,
      includeTwoPairs: true,
    },
  },
  nordic50: {
    label: 'Nordic (50 bonus, no pairs)',
    rules: {
      upperBonusThreshold: 63,
      upperBonusPoints: 50,
      includeOnePair: false,
      includeTwoPairs: false,
    },
  },
  noPairs35: {
    label: 'No pairs (35 bonus)',
    rules: {
      upperBonusThreshold: 63,
      upperBonusPoints: 35,
      includeOnePair: false,
      includeTwoPairs: false,
    },
  },
}

export const UPPER_CATEGORIES: Category[] = [
  'ones',
  'twos',
  'threes',
  'fours',
  'fives',
  'sixes',
]

const LOWER_BASE: Category[] = [
  'onePair',
  'twoPairs',
  'threeOfAKind',
  'fourOfAKind',
  'smallStraight',
  'largeStraight',
  'fullHouse',
  'yatzy',
  'chance',
]

export function getLowerCategories(rules: YatzyRules): Category[] {
  return LOWER_BASE.filter((c) => {
    if (c === 'onePair') return rules.includeOnePair
    if (c === 'twoPairs') return rules.includeTwoPairs
    return true
  })
}

export function getAllCategories(rules: YatzyRules): Category[] {
  return [...UPPER_CATEGORIES, ...getLowerCategories(rules)]
}

/** Memo key: per active category score, or "-" if still open (0 is a valid score). */
export function scorecardKey(scorecard: Scorecard, rules: YatzyRules): string {
  return getAllCategories(rules)
    .map((c) => (scorecard[c] !== undefined ? String(scorecard[c]) : '-'))
    .join(',')
}

export function categoryCount(rules: YatzyRules): number {
  return getAllCategories(rules).length
}

export function availableCategories(
  scorecard: Scorecard,
  rules: YatzyRules = DEFAULT_RULES,
): Category[] {
  return getAllCategories(rules).filter((c) => scorecard[c] === undefined)
}

export function usedCategories(
  scorecard: Scorecard,
  rules: YatzyRules = DEFAULT_RULES,
): Category[] {
  return getAllCategories(rules).filter((c) => scorecard[c] !== undefined)
}

export function upperSectionTotal(scorecard: Scorecard): number {
  return UPPER_CATEGORIES.reduce((sum, c) => sum + (scorecard[c] ?? 0), 0)
}

export function upperBonus(
  scorecard: Scorecard,
  rules: YatzyRules = DEFAULT_RULES,
): number {
  return upperSectionTotal(scorecard) >= rules.upperBonusThreshold
    ? rules.upperBonusPoints
    : 0
}

export function grandTotal(
  scorecard: Scorecard,
  rules: YatzyRules = DEFAULT_RULES,
): number {
  const cats = getAllCategories(rules)
  const base = cats.reduce((sum, c) => sum + (scorecard[c] ?? 0), 0)
  const allUpperUsed = UPPER_CATEGORIES.every((c) => scorecard[c] !== undefined)
  return base + (allUpperUsed ? upperBonus(scorecard, rules) : 0)
}

export function rulesEqual(a: YatzyRules, b: YatzyRules): boolean {
  return (
    a.upperBonusThreshold === b.upperBonusThreshold &&
    a.upperBonusPoints === b.upperBonusPoints &&
    a.includeOnePair === b.includeOnePair &&
    a.includeTwoPairs === b.includeTwoPairs
  )
}

export function sanitizeScorecard(
  scorecard: Scorecard,
  rules: YatzyRules,
): Scorecard {
  const allowed = new Set(getAllCategories(rules))
  const next: Scorecard = {}
  for (const [cat, score] of Object.entries(scorecard) as [Category, number][]) {
    if (allowed.has(cat)) next[cat] = score
  }
  return next
}

const STORAGE_KEY = 'yatzy-solver-rules'

export function loadRulesFromStorage(): YatzyRules {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_RULES
    const parsed = JSON.parse(raw) as Partial<YatzyRules>
    return { ...DEFAULT_RULES, ...parsed }
  } catch {
    return DEFAULT_RULES
  }
}

export function saveRulesToStorage(rules: YatzyRules): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rules))
}
