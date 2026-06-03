import { scoreCategory } from './scoring'
import {
  availableCategories,
  type Category,
  type DieValue,
  type Scorecard,
  UPPER_CATEGORIES,
  upperSectionTotal,
} from './types'

export type RecommendationKind = 'keep' | 'score'

export interface KeepRecommendation {
  kind: 'keep'
  keepMask: boolean[]
  expectedValue: number
  explanation: string
  /** Best category to score with current dice (shown on scorecard). */
  targetCategory: Category
  targetScore: number
}

export interface ScoreRecommendation {
  kind: 'score'
  category: Category
  score: number
  value: number
  explanation: string
}

export type Recommendation = KeepRecommendation | ScoreRecommendation

export type SolveStrategy = 'candidate' | 'full'

export const ALL_CATEGORIES_LIST: Category[] = [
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
]

const ALL_CATEGORIES = ALL_CATEGORIES_LIST

/** Dice histogram: index 0 = ones, index 5 = sixes. */
type Counts = [number, number, number, number, number, number]

// Expected score per category over a fresh 3-roll turn played optimally.
// Computed by: npx tsx scripts/compute-expected-futures.ts
// Used as opportunity cost: score - expected_future = "surplus above average future roll".
// Maximising surplus picks categories where we exceed typical expectations most.
const EXPECTED_FUTURE: Record<Category, number> = {
  ones: 2.11,
  twos: 4.21,
  threes: 6.32,
  fours: 8.43,
  fives: 10.53,
  sixes: 12.64,
  onePair: 10.63,
  twoPairs: 11.91,
  threeOfAKind: 9.55,
  fourOfAKind: 4.57,
  smallStraight: 18.46,
  largeStraight: 10.44,
  fullHouse: 6.97,
  yatzy: 2.30,
  chance: 23.33,
}

let categoryValueMemo = new Map<string, number>()

function bestCategoryValueFromCounts(
  counts: Counts,
  scorecard: Scorecard,
): number {
  const key = `${countsKey(counts)}|${scorecardKey(scorecard)}`
  const cached = categoryValueMemo.get(key)
  if (cached !== undefined) return cached
  const v = bestCategoryValue(countsToDice(counts), scorecard)?.value ?? 0
  categoryValueMemo.set(key, v)
  return v
}

function bestCategoryValue(
  dice: DieValue[],
  scorecard: Scorecard,
): { category: Category; score: number; value: number } | null {
  const open = availableCategories(scorecard)
  if (open.length === 0) return null

  const upperTotal = upperSectionTotal(scorecard)

  let best: { category: Category; score: number; value: number } | null = null

  for (const category of open) {
    const score = scoreCategory(dice, category)

    // Strategic surplus: how much this score exceeds a typical future roll.
    // Maximising surplus means we score where we beat expectations the most,
    // preserving "easy" slots (e.g. Chance) for weaker future rolls.
    let value = score - EXPECTED_FUTURE[category]

    // Upper-section bonus incentive.
    if (UPPER_CATEGORIES.includes(category) && score > 0) {
      const face = UPPER_CATEGORIES.indexOf(category) + 1
      const newTotal = upperTotal + score
      if (newTotal >= 63 && upperTotal < 63) {
        // Clinches the 35-pt bonus — extremely valuable.
        value += 28
      } else if (score >= face * 3) {
        // Scoring at or above the "3 per face" on-track threshold.
        value += 5
      }
    }

    if (!best || value > best.value) {
      best = { category, score, value }
    }
  }

  return best
}

function diceToCounts(dice: DieValue[]): Counts {
  const c: Counts = [0, 0, 0, 0, 0, 0]
  for (const d of dice) c[d - 1]++
  return c
}

function countsToDice(counts: Counts): DieValue[] {
  const dice: DieValue[] = []
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < counts[i]; j++) {
      dice.push((i + 1) as DieValue)
    }
  }
  return dice
}

function countsKey(c: Counts): string {
  return c.join(',')
}

function totalDice(c: Counts): number {
  return c[0] + c[1] + c[2] + c[3] + c[4] + c[5]
}

function addCounts(a: Counts, b: Counts): Counts {
  return [
    a[0] + b[0],
    a[1] + b[1],
    a[2] + b[2],
    a[3] + b[3],
    a[4] + b[4],
    a[5] + b[5],
  ]
}

function subtractCounts(from: Counts, sub: Counts): Counts {
  return [
    from[0] - sub[0],
    from[1] - sub[1],
    from[2] - sub[2],
    from[3] - sub[3],
    from[4] - sub[4],
    from[5] - sub[5],
  ]
}

function scorecardKey(scorecard: Scorecard): string {
  return ALL_CATEGORIES.map((c) => (scorecard[c] !== undefined ? '1' : '0')).join('')
}

/** All ways to distribute n pips across 6 faces (stars-and-bars). */
function enumerateRollDistributions(n: number): Counts[] {
  const out: Counts[] = []
  const cur: Counts = [0, 0, 0, 0, 0, 0]

  function rec(face: number, left: number) {
    if (face === 5) {
      cur[5] = left
      out.push([...cur] as Counts)
      return
    }
    for (let k = 0; k <= left; k++) {
      cur[face] = k
      rec(face + 1, left - k)
    }
  }

  rec(0, n)
  return out
}

const FACTORIAL = [1, 1, 2, 6, 24, 120] as const

const ROLL_DISTRIBUTIONS: Counts[][] = Array.from({ length: 6 }, (_, n) =>
  enumerateRollDistributions(n),
)

function distributionProbability(dist: Counts, n: number): number {
  if (n === 0) return 1
  let denom = 1
  for (const k of dist) {
    denom *= FACTORIAL[k]
  }
  return (FACTORIAL[n] / denom) * 6 ** -n
}

function allSubMultisets(counts: Counts): Counts[] {
  const subs: Counts[] = []

  function rec(face: number, keep: Counts) {
    if (face === 6) {
      subs.push([...keep] as Counts)
      return
    }
    for (let k = 0; k <= counts[face]; k++) {
      keep[face] = k
      rec(face + 1, keep)
    }
  }

  rec(0, [0, 0, 0, 0, 0, 0])
  return subs
}

function maskKey(mask: boolean[]): string {
  return mask.map((k) => (k ? '1' : '0')).join('')
}

function candidateKeepMasks(dice: DieValue[]): boolean[][] {
  const masks: boolean[][] = []
  const seen = new Set<string>()

  const add = (mask: boolean[]) => {
    const key = maskKey(mask)
    if (!seen.has(key)) {
      seen.add(key)
      masks.push([...mask])
    }
  }

  add([false, false, false, false, false])

  for (let face = 1; face <= 6; face++) {
    add(dice.map((d) => d === face))
  }

  const byValue = new Map<number, number[]>()
  dice.forEach((d, i) => {
    const arr = byValue.get(d) ?? []
    arr.push(i)
    byValue.set(d, arr)
  })

  for (const indices of byValue.values()) {
    if (indices.length >= 2) {
      const mask = Array(5).fill(false)
      for (const i of indices) mask[i] = true
      add(mask)
    }
  }

  const sortedUnique = [...new Set(dice)].sort((a, b) => a - b)
  for (let start = 1; start <= 3; start++) {
    const seq = [start, start + 1, start + 2, start + 3]
    if (seq.every((v) => sortedUnique.includes(v as DieValue))) {
      add(dice.map((d) => seq.includes(d)))
    }
  }

  add([true, true, true, true, true])

  return masks
}

function keptCountsFromMask(dice: DieValue[], mask: boolean[]): Counts {
  const c: Counts = [0, 0, 0, 0, 0, 0]
  dice.forEach((d, i) => {
    if (mask[i]) c[d - 1]++
  })
  return c
}

let maxEvMemo = new Map<string, MaxEvResult>()

interface MaxEvResult {
  value: number
  keep: Counts
}

function maxEvFromCounts(
  counts: Counts,
  rerollsLeft: number,
  scorecard: Scorecard,
): MaxEvResult {
  const key = `${countsKey(counts)}|${rerollsLeft}|${scorecardKey(scorecard)}`
  const cached = maxEvMemo.get(key)
  if (cached !== undefined) return cached

  if (rerollsLeft === 0) {
    const v = bestCategoryValueFromCounts(counts, scorecard)
    const result: MaxEvResult = { value: v, keep: [0, 0, 0, 0, 0, 0] }
    maxEvMemo.set(key, result)
    return result
  }

  let best: MaxEvResult = { value: -Infinity, keep: [0, 0, 0, 0, 0, 0] }

  for (const keep of allSubMultisets(counts)) {
    const rerollN = totalDice(subtractCounts(counts, keep))
    let ev = 0

    for (const roll of ROLL_DISTRIBUTIONS[rerollN]) {
      const after = addCounts(keep, roll)
      const p = distributionProbability(roll, rerollN)

      if (rerollsLeft === 1) {
        ev += p * bestCategoryValueFromCounts(after, scorecard)
      } else {
        ev += p * maxEvFromCounts(after, rerollsLeft - 1, scorecard).value
      }
    }

    if (ev > best.value) {
      best = { value: ev, keep: [...keep] as Counts }
    }
  }

  maxEvMemo.set(key, best)
  return best
}

function maskFromKeepCounts(dice: DieValue[], keep: Counts): boolean[] {
  const remaining: Counts = [...keep] as Counts
  return dice.map((d) => {
    const i = d - 1
    if (remaining[i] > 0) {
      remaining[i]--
      return true
    }
    return false
  })
}

/** Exact EV for one positional keep mask (all subsets of outcomes, optimal future keeps). */
function evForKeepMask(
  dice: DieValue[],
  mask: boolean[],
  rerollsLeft: number,
  scorecard: Scorecard,
): number {
  const keep = keptCountsFromMask(dice, mask)
  const rerollN = 5 - dice.filter((_, i) => mask[i]).length
  let ev = 0

  for (const roll of ROLL_DISTRIBUTIONS[rerollN]) {
    const after = addCounts(keep, roll)
    const p = distributionProbability(roll, rerollN)

    if (rerollsLeft === 1) {
      ev += p * bestCategoryValueFromCounts(after, scorecard)
    } else {
      ev += p * maxEvFromCounts(after, rerollsLeft - 1, scorecard).value
    }
  }

  return ev
}

function buildScoreRecommendation(
  dice: DieValue[],
  scorecard: Scorecard,
  prefix?: string,
): ScoreRecommendation | null {
  const best = bestCategoryValue(dice, scorecard)
  if (!best) return null

  const explanation =
    prefix ??
    (best.score > 0
      ? `Score ${best.score} points in this category.`
      : 'No combination fits — consider scoring 0 here to save better categories.')

  return {
    kind: 'score',
    category: best.category,
    score: best.score,
    value: Math.round(best.value * 10) / 10,
    explanation,
  }
}

function buildKeepRecommendation(
  dice: DieValue[],
  bestMask: boolean[],
  bestEv: number,
  rerollsLeft: number,
  scorecard: Scorecard,
): Recommendation | null {
  const keptFaces = dice.filter((_, i) => bestMask[i])
  const rerollCount = 5 - keptFaces.length

  if (rerollCount === 0) {
    return buildScoreRecommendation(
      dice,
      scorecard,
      'Keep all dice — no benefit from rerolling.',
    )
  }

  const target = bestCategoryValue(dice, scorecard)
  if (!target) return null

  const explanation =
    rerollCount === 5
      ? `Reroll all dice (${rerollsLeft} reroll${rerollsLeft > 1 ? 's' : ''} left).`
      : `Keep ${keptFaces.join(', ')} — reroll ${rerollCount} die${rerollCount > 1 ? 's' : ''}.`

  return {
    kind: 'keep',
    keepMask: bestMask,
    expectedValue: Math.round(bestEv * 10) / 10,
    explanation,
    targetCategory: target.category,
    targetScore: target.score,
  }
}

/** Category to highlight on the scorecard for any recommendation. */
export function recommendedCategory(
  recommendation: Recommendation | null,
): Category | undefined {
  if (!recommendation) return undefined
  if (recommendation.kind === 'score') return recommendation.category
  return recommendation.targetCategory
}

export function solveWithStrategy(
  dice: DieValue[],
  rollNumber: 1 | 2 | 3,
  scorecard: Scorecard,
  strategy: SolveStrategy = 'full',
): Recommendation | null {
  maxEvMemo = new Map()
  categoryValueMemo = new Map()
  const rerollsLeft = 3 - rollNumber

  if (rerollsLeft > 0) {
    if (strategy === 'full') {
      const counts = diceToCounts(dice)
      const { value: bestEv, keep } = maxEvFromCounts(counts, rerollsLeft, scorecard)
      const bestMask = maskFromKeepCounts(dice, keep)
      return buildKeepRecommendation(dice, bestMask, bestEv, rerollsLeft, scorecard)
    }

    const masks = candidateKeepMasks(dice)
    let bestMask: boolean[] = Array(5).fill(false)
    let bestEv = -Infinity

    for (const keepMask of masks) {
      const ev = evForKeepMask(dice, keepMask, rerollsLeft, scorecard)
      if (ev > bestEv) {
        bestEv = ev
        bestMask = keepMask
      }
    }

    return buildKeepRecommendation(dice, bestMask, bestEv, rerollsLeft, scorecard)
  }

  return buildScoreRecommendation(dice, scorecard)
}

/** Exact solver: all 32 keep subsets, full outcome distribution (multiset DP). */
export function solve(
  dice: DieValue[],
  rollNumber: 1 | 2 | 3,
  scorecard: Scorecard,
): Recommendation | null {
  return solveWithStrategy(dice, rollNumber, scorecard, 'full')
}

export function allCategoryScores(
  dice: DieValue[],
  scorecard: Scorecard,
): { category: Category; score: number; available: boolean }[] {
  const open = new Set(availableCategories(scorecard))
  return ALL_CATEGORIES.map((category) => ({
    category,
    score: scoreCategory(dice, category),
    available: open.has(category),
  }))
}
