/**
 * Compare candidate-mask solver vs full 32-subset exact enumeration.
 * Run: npx tsx scripts/benchmark-solver.ts
 */
import {
  solveWithStrategy,
  type SolveStrategy,
} from '../src/lib/yatzy/solver.ts'
import type { DieValue } from '../src/lib/yatzy/types.ts'

const CASES: { name: string; dice: DieValue[]; roll: 1 | 2 | 3; expectCategory?: string }[] = [
  { name: 'opening roll', dice: [1, 2, 3, 4, 5], roll: 1 },
  { name: 'triple + pair', dice: [4, 4, 4, 2, 1], roll: 1 },
  { name: 'two pairs', dice: [6, 6, 3, 3, 1], roll: 1 },
  { name: 'near straight', dice: [2, 3, 4, 5, 1], roll: 1 },
  { name: 'second roll', dice: [5, 5, 5, 2, 1], roll: 2 },
  { name: 'bug: four-sixes+five → NOT chance', dice: [6, 6, 6, 6, 5], roll: 3, expectCategory: 'fourOfAKind' },
  { name: 'large straight', dice: [2, 3, 4, 5, 6], roll: 3, expectCategory: 'largeStraight' },
  { name: 'yatzy', dice: [6, 6, 6, 6, 6], roll: 3, expectCategory: 'yatzy' },
  { name: 'full house', dice: [6, 6, 6, 5, 5], roll: 3, expectCategory: 'fullHouse' },
  { name: 'force chance sacrifice', dice: [1, 1, 2, 2, 3], roll: 3 },
]

const STRATEGIES: SolveStrategy[] = ['candidate', 'full']

function maskLabel(mask: boolean[], dice: DieValue[]): string {
  const kept = dice.filter((_, i) => mask[i])
  return kept.length === 0 ? 'reroll all' : `keep [${kept.join(',')}]`
}

function run() {
  console.log('Yatzy solver benchmark\n')

  for (const { name, dice, roll, expectCategory } of CASES) {
    console.log(`── ${name}: [${dice.join(',')}] roll ${roll}`)

    const results: Record<
      string,
      { ms: number; rec: ReturnType<typeof solveWithStrategy> }
    > = {}

    for (const strategy of STRATEGIES) {
      const t0 = performance.now()
      const rec = solveWithStrategy(dice, roll, {}, strategy)
      const ms = performance.now() - t0
      results[strategy] = { ms, rec }

      if (rec?.kind === 'keep') {
        console.log(
          `  ${strategy.padEnd(10)} ${ms.toFixed(0)}ms  → ${maskLabel(rec.keepMask, dice)} (ev ${rec.expectedValue})`,
        )
      } else if (rec?.kind === 'score') {
        console.log(
          `  ${strategy.padEnd(10)} ${ms.toFixed(0)}ms  → score ${rec.category} (${rec.score} pts)`,
        )
      } else {
        console.log(`  ${strategy.padEnd(10)} ${ms.toFixed(0)}ms  → none`)
      }
    }

    const a = results.candidate.rec
    const b = results.full.rec
    if (a?.kind === 'keep' && b?.kind === 'keep') {
      const same = a.keepMask.every((k, i) => k === b.keepMask[i])
      if (!same) console.log('  ⚠ DIFFERENT keep advice (candidate vs full)')
    } else if (a?.kind === 'score' && b?.kind === 'score' && a.category !== b.category) {
      console.log('  ⚠ DIFFERENT score category (candidate vs full)')
    }

    if (expectCategory) {
      const got = b?.kind === 'score' ? b.category : '(keep)'
      const ok = got === expectCategory
      console.log(`  ${ok ? '✓' : '✗ FAIL'} expected full→${expectCategory}, got ${got}`)
    }

    console.log()
  }
}

run()
