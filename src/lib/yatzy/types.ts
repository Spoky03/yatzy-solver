export type DieValue = 1 | 2 | 3 | 4 | 5 | 6

/** Every category the app understands (some may be disabled per rules). */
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

export {
  UPPER_CATEGORIES,
  getLowerCategories,
  getAllCategories,
  scorecardKey,
  availableCategories,
  usedCategories,
  upperSectionTotal,
  upperBonus,
  grandTotal,
  DEFAULT_RULES,
  type YatzyRules,
} from './rules'

/** @deprecated Use getLowerCategories(rules) */
export const LOWER_CATEGORIES = [
  'onePair',
  'twoPairs',
  'threeOfAKind',
  'fourOfAKind',
  'smallStraight',
  'largeStraight',
  'fullHouse',
  'yatzy',
  'chance',
] as const satisfies readonly Category[]
