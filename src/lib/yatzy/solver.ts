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

const ALL_CATEGORIES: Category[] = [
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

function sampleOutcomes(count: number, samples = 36): DieValue[][] {
  if (count <= 2) return enumerateOutcomes(count)
  const out: DieValue[][] = []
  for (let i = 0; i < samples; i++) {
    out.push(
      Array.from(
        { length: count },
        () => (Math.floor(Math.random() * 6) + 1) as DieValue,
      ),
    )
  }
  return out
}

function maskKey(mask: boolean[]): string {
  return mask.map((k) => (k ? '1' : '0')).join('')
}

/** Plausible keep strategies — avoids evaluating all 32 subsets. */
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

const evMemo = new Map<string, number>()

function evCacheKey(
  dice: DieValue[],
  keepMask: boolean[],
  rerollsLeft: number,
  scorecard: Scorecard,
): string {
  const sorted = [...dice].sort().join('')
  const used = ALL_CATEGORIES.map((c) => (scorecard[c] !== undefined ? '1' : '0')).join('')
  return `${sorted}|${maskKey(keepMask)}|${rerollsLeft}|${used}`
}

function expectedValueAfterRerolls(
  dice: DieValue[],
  keepMask: boolean[],
  rerollsLeft: number,
  scorecard: Scorecard,
): number {
  const cacheKey = evCacheKey(dice, keepMask, rerollsLeft, scorecard)
  const cached = evMemo.get(cacheKey)
  if (cached !== undefined) return cached

  const kept = dice.filter((_, i) => keepMask[i])
  const rerollCount = 5 - kept.length

  if (rerollsLeft === 0) {
    const best = bestCategoryValue(dice, scorecard)
    const result = best?.value ?? 0
    evMemo.set(cacheKey, result)
    return result
  }

  const outcomes = sampleOutcomes(rerollCount)
  const prob = 1 / outcomes.length
  let ev = 0

  for (const rolled of outcomes) {
    const nextDice = [...kept, ...rolled] as DieValue[]
    if (rerollsLeft === 1) {
      const best = bestCategoryValue(nextDice, scorecard)
      ev += prob * (best?.value ?? 0)
    } else {
      let bestEv = 0
      for (const m of candidateKeepMasks(nextDice)) {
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

  evMemo.set(cacheKey, ev)
  return ev
}

export function solve(
  dice: DieValue[],
  rollNumber: 1 | 2 | 3,
  scorecard: Scorecard,
): Recommendation | null {
  evMemo.clear()
  const rerollsLeft = 3 - rollNumber

  if (rerollsLeft > 0) {
    let bestMask: boolean[] = Array(5).fill(false)
    let bestEv = -Infinity

    for (const keepMask of candidateKeepMasks(dice)) {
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
  return ALL_CATEGORIES.map((category) => ({
    category,
    score: scoreCategory(dice, category),
    available: open.has(category),
  }))
}
