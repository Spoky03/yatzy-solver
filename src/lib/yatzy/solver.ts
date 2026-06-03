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
}

export interface ScoreRecommendation {
  kind: 'score'
  category: Category
  score: number
  value: number
  explanation: string
}

export type Recommendation = KeepRecommendation | ScoreRecommendation

function bestCategoryValue(
  dice: DieValue[],
  scorecard: Scorecard,
): { category: Category; score: number; value: number } | null {
  const open = availableCategories(scorecard)
  if (open.length === 0) return null

  const upperTotal = upperSectionTotal(scorecard)
  const upperOpen = open.filter((c) => UPPER_CATEGORIES.includes(c))
  const turnsLeft = open.length

  let best: { category: Category; score: number; value: number } | null = null

  for (const category of open) {
    const score = scoreCategory(dice, category)
    let value = score

    if (UPPER_CATEGORIES.includes(category)) {
      const face = UPPER_CATEGORIES.indexOf(category) + 1
      const potential = upperTotal + score
      if (potential < 63 && upperOpen.length > 0) {
        const gap = 63 - potential
        value += Math.max(0, (18 - gap) * 0.5)
      }
      if (score === 0 && turnsLeft > 6) {
        value -= face * 0.3
      }
    }

    if (category === 'yatzy' && score === 0 && turnsLeft > 4) {
      value -= 12
    }
    if (category === 'largeStraight' && score === 0 && turnsLeft > 5) {
      value -= 8
    }
    if (category === 'smallStraight' && score === 0 && turnsLeft > 5) {
      value -= 5
    }

    if (score > 0) {
      value += score * 0.05
    }

    if (!best || value > best.value) {
      best = { category, score, value }
    }
  }

  return best
}

function enumerateOutcomes(count: number): DieValue[][] {
  if (count === 0) return [[]]
  const smaller = enumerateOutcomes(count - 1)
  const out: DieValue[][] = []
  for (const tail of smaller) {
    for (let v = 1; v <= 6; v++) {
      out.push([v as DieValue, ...tail])
    }
  }
  return out
}

function expectedValueAfterRerolls(
  dice: DieValue[],
  keepMask: boolean[],
  rerollsLeft: number,
  scorecard: Scorecard,
): number {
  const kept = dice.filter((_, i) => keepMask[i])
  const rerollCount = 5 - kept.length

  if (rerollsLeft === 0 || rerollCount === 5 && kept.length === 0) {
    const best = bestCategoryValue(dice, scorecard)
    return best?.value ?? 0
  }

  const outcomes = enumerateOutcomes(rerollCount)
  const prob = 1 / outcomes.length
  let ev = 0

  for (const rolled of outcomes) {
    const nextDice = [...kept, ...rolled] as DieValue[]
    if (rerollsLeft === 1) {
      const best = bestCategoryValue(nextDice, scorecard)
      ev += prob * (best?.value ?? 0)
    } else {
      let bestEv = 0
      for (let mask = 0; mask < 32; mask++) {
        const m = Array.from({ length: 5 }, (_, i) => ((mask >> i) & 1) === 1)
        const evKeep = expectedValueAfterRerolls(
          nextDice,
          m,
          rerollsLeft - 1,
          scorecard,
        )
        bestEv = Math.max(bestEv, evKeep)
      }
      ev += prob * bestEv
    }
  }

  return ev
}

export function solve(
  dice: DieValue[],
  rollNumber: 1 | 2 | 3,
  scorecard: Scorecard,
): Recommendation | null {
  const rerollsLeft = 3 - rollNumber

  if (rerollsLeft > 0) {
    let bestMask: boolean[] = Array(5).fill(false)
    let bestEv = -Infinity

    for (let mask = 0; mask < 32; mask++) {
      const keepMask = Array.from({ length: 5 }, (_, i) => ((mask >> i) & 1) === 1)
      const ev = expectedValueAfterRerolls(dice, keepMask, rerollsLeft, scorecard)
      if (ev > bestEv) {
        bestEv = ev
        bestMask = keepMask
      }
    }

    const keptFaces = dice.filter((_, i) => bestMask[i])
    const rerollCount = 5 - keptFaces.length
    const explanation =
      rerollCount === 0
        ? 'Keep all dice — no benefit from rerolling.'
        : rerollCount === 5
          ? `Reroll all dice (${rerollsLeft} reroll${rerollsLeft > 1 ? 's' : ''} left).`
          : `Keep ${keptFaces.join(', ')} — reroll ${rerollCount} die${rerollCount > 1 ? 's' : ''}.`

    return {
      kind: 'keep',
      keepMask: bestMask,
      expectedValue: Math.round(bestEv * 10) / 10,
      explanation,
    }
  }

  const best = bestCategoryValue(dice, scorecard)
  if (!best) return null

  return {
    kind: 'score',
    category: best.category,
    score: best.score,
    value: Math.round(best.value * 10) / 10,
    explanation:
      best.score > 0
        ? `Score ${best.score} points in this category.`
        : 'No combination fits — consider scoring 0 here to save better categories.',
  }
}

export function allCategoryScores(
  dice: DieValue[],
  scorecard: Scorecard,
): { category: Category; score: number; available: boolean }[] {
  const open = new Set(availableCategories(scorecard))
  return (['ones', 'twos', 'threes', 'fours', 'fives', 'sixes', 'onePair', 'twoPairs', 'threeOfAKind', 'fourOfAKind', 'smallStraight', 'largeStraight', 'fullHouse', 'yatzy', 'chance'] as Category[]).map(
    (category) => ({
      category,
      score: scoreCategory(dice, category),
      available: open.has(category),
    }),
  )
}
