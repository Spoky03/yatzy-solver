/**
 * Play full Yatzy games with the TypeScript exact solver (fast vs Python expert).
 * Usage: npx tsx scripts/play-expert-games.ts <games> [seed]
 * Prints JSON: { "scores": number[], "mean": number, "std": number }
 */
import { solve } from '../src/lib/yatzy/solver.ts'
import { scoreCategory } from '../src/lib/yatzy/scoring.ts'
import {
  CATEGORIES,
  grandTotal,
  type Category,
  type DieValue,
  type Scorecard,
} from '../src/lib/yatzy/types.ts'
import type { Recommendation } from '../src/lib/yatzy/solver.ts'

const NUM_KEEP = 32

function rollDice(): DieValue[] {
  return Array.from(
    { length: 5 },
    () => (1 + Math.floor(Math.random() * 6)) as DieValue,
  )
}

function recommendationToAction(rec: Recommendation): number {
  if (rec.kind === 'score') {
    return NUM_KEEP + CATEGORIES.indexOf(rec.category)
  }
  let idx = 0
  for (let i = 0; i < 5; i++) {
    if (rec.keepMask[i]) idx |= 1 << i
  }
  return idx
}

function applyKeep(dice: DieValue[], action: number): DieValue[] {
  return dice.map((d, i) =>
    (action >> i) & 1 ? d : ((1 + Math.floor(Math.random() * 6)) as DieValue),
  )
}

function playOneGame(): number {
  let dice = rollDice()
  let rollNumber: 1 | 2 | 3 = 1
  let scorecard: Scorecard = {}

  for (;;) {
    const rec = solve(dice, rollNumber, scorecard)
    if (!rec) break

    const action = recommendationToAction(rec)
    if (action < NUM_KEEP) {
      dice = applyKeep(dice, action)
      rollNumber = Math.min(3, rollNumber + 1) as 1 | 2 | 3
    } else {
      const cat = CATEGORIES[action - NUM_KEEP] as Category
      scorecard = { ...scorecard, [cat]: scoreCategory(dice, cat) }
      if (Object.keys(scorecard).length >= CATEGORIES.length) {
        return grandTotal(scorecard)
      }
      rollNumber = 1
      dice = rollDice()
    }
  }
  return grandTotal(scorecard)
}

function main() {
  const games = parseInt(process.argv[2] ?? '100', 10)
  const seed = parseInt(process.argv[3] ?? '0', 10)
  // Simple seeded PRNG for reproducibility (matches env-style seeds loosely)
  let s = seed
  const rand = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    return s / 0x7fffffff
  }
  const origRandom = Math.random
  Math.random = () => rand()

  const scores: number[] = []
  const t0 = performance.now()
  for (let g = 0; g < games; g++) {
    scores.push(playOneGame())
  }
  Math.random = origRandom

  const mean = scores.reduce((a, b) => a + b, 0) / scores.length
  const variance =
    scores.reduce((a, b) => a + (b - mean) ** 2, 0) / scores.length
  const std = Math.sqrt(variance)

  console.log(
    JSON.stringify({
      scores,
      mean: Math.round(mean * 10) / 10,
      std: Math.round(std * 10) / 10,
      games,
      seconds: Math.round((performance.now() - t0) / 10) / 100,
    }),
  )
}

main()
