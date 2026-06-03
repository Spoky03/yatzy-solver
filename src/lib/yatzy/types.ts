export type DieValue = 1 | 2 | 3 | 4 | 5 | 6

export const CATEGORIES = [
  'ones',
  'twos',
  'threes',
  'fours',
  'fives',
  'sixes',
  'onePair',
  'twoPairs',
  'threeOfAKind',
  'fourOfAKind',
  'smallStraight',
  'largeStraight',
  'fullHouse',
  'yatzy',
  'chance',
] as const

export type Category = (typeof CATEGORIES)[number]

export const UPPER_CATEGORIES: Category[] = [
  'ones',
  'twos',
  'threes',
  'fours',
  'fives',
  'sixes',
]

export const LOWER_CATEGORIES: Category[] = [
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

export const CATEGORY_LABELS: Record<Category, string> = {
  ones: 'Ones',
  twos: 'Twos',
  threes: 'Threes',
  fours: 'Fours',
  fives: 'Fives',
  sixes: 'Sixes',
  onePair: 'One Pair',
  twoPairs: 'Two Pairs',
  threeOfAKind: 'Three of a Kind',
  fourOfAKind: 'Four of a Kind',
  smallStraight: 'Small Straight',
  largeStraight: 'Large Straight',
  fullHouse: 'Full House',
  yatzy: 'Yatzy',
  chance: 'Chance',
}

export type Scorecard = Partial<Record<Category, number>>

export interface GameState {
  dice: DieValue[]
  rollNumber: 1 | 2 | 3
  scorecard: Scorecard
}

export function emptyScorecard(): Scorecard {
  return {}
}

export function usedCategories(scorecard: Scorecard): Category[] {
  return CATEGORIES.filter((c) => scorecard[c] !== undefined)
}

export function availableCategories(scorecard: Scorecard): Category[] {
  return CATEGORIES.filter((c) => scorecard[c] === undefined)
}

export function upperSectionTotal(scorecard: Scorecard): number {
  return UPPER_CATEGORIES.reduce((sum, c) => sum + (scorecard[c] ?? 0), 0)
}

export function upperBonus(scorecard: Scorecard): number {
  return upperSectionTotal(scorecard) >= 63 ? 35 : 0
}

export function grandTotal(scorecard: Scorecard): number {
  const filled = CATEGORIES.filter((c) => scorecard[c] !== undefined)
  const base = filled.reduce((sum, c) => sum + (scorecard[c] ?? 0), 0)
  const allUpperUsed = UPPER_CATEGORIES.every((c) => scorecard[c] !== undefined)
  return base + (allUpperUsed ? upperBonus(scorecard) : 0)
}
