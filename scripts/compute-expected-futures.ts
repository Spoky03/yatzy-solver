/**
 * Computes E[score in category X | fresh 3-roll turn, optimal keep/reroll for X]
 * for each rule preset (game type). Writes TS + Python data files.
 *
 * Run: npm run compute:expected-futures
 */
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { scoreCategory } from '../src/lib/yatzy/scoring.ts'
import {
  getAllCategories,
  RULE_PRESETS,
  type YatzyRules,
} from '../src/lib/yatzy/rules.ts'
import type { Category, DieValue } from '../src/lib/yatzy/types.ts'

type Counts = [number, number, number, number, number, number]

function countsToDice(c: Counts): DieValue[] {
  const dice: DieValue[] = []
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < c[i]; j++) dice.push((i + 1) as DieValue)
  return dice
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

function subtractCounts(a: Counts, b: Counts): Counts {
  return [
    a[0] - b[0],
    a[1] - b[1],
    a[2] - b[2],
    a[3] - b[3],
    a[4] - b[4],
    a[5] - b[5],
  ]
}

function totalDice(c: Counts): number {
  return c[0] + c[1] + c[2] + c[3] + c[4] + c[5]
}

function enumerateDistributions(n: number): Counts[] {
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

const FACT = [1, 1, 2, 6, 24, 120]
function prob(dist: Counts, n: number): number {
  if (n === 0) return 1
  let denom = 1
  for (const k of dist) denom *= FACT[k]
  return (FACT[n] / denom) * 6 ** -n
}

const DISTS = Array.from({ length: 6 }, (_, n) => enumerateDistributions(n))

function allSubMultisets(c: Counts): Counts[] {
  const out: Counts[] = []
  function rec(face: number, keep: Counts) {
    if (face === 6) {
      out.push([...keep] as Counts)
      return
    }
    for (let k = 0; k <= c[face]; k++) {
      keep[face] = k
      rec(face + 1, keep)
    }
  }
  rec(0, [0, 0, 0, 0, 0, 0])
  return out
}

function freshTurnEV(category: Category): number {
  const memo = new Map<string, number>()

  function maxEv(counts: Counts, rerollsLeft: number): number {
    const key = `${counts.join(',')}|${rerollsLeft}|${category}`
    if (memo.has(key)) return memo.get(key)!

    if (rerollsLeft === 0) {
      const v = scoreCategory(countsToDice(counts), category)
      memo.set(key, v)
      return v
    }

    let best = -Infinity
    for (const keep of allSubMultisets(counts)) {
      const rerollN = totalDice(subtractCounts(counts, keep))
      let ev = 0
      for (const roll of DISTS[rerollN]) {
        const after = addCounts(keep, roll)
        ev += prob(roll, rerollN) * maxEv(after, rerollsLeft - 1)
      }
      best = Math.max(best, ev)
    }

    memo.set(key, best)
    return best
  }

  let ev = 0
  for (const roll of DISTS[5]) {
    ev += prob(roll, 5) * maxEv(roll, 2)
  }
  return ev
}

function computeForRules(rules: YatzyRules): Record<string, number> {
  const cats = getAllCategories(rules)
  const out: Record<string, number> = {}
  for (const category of cats) {
    const t0 = performance.now()
    const ev = freshTurnEV(category)
    const ms = (performance.now() - t0).toFixed(0)
    out[category] = Math.round(ev * 100) / 100
    console.log(`  ${category}: ${out[category].toFixed(2)}  (${ms}ms)`)
  }
  return out
}

const allData: Record<string, Record<string, number>> = {}

console.log('Computing expected futures per game type...\n')

for (const [gameTypeId, { label, rules }] of Object.entries(RULE_PRESETS)) {
  console.log(`── ${gameTypeId}: ${label}`)
  allData[gameTypeId] = computeForRules(rules)
  console.log()
}

const repoRoot = resolve(import.meta.dirname, '..')
const tsPath = resolve(repoRoot, 'src/lib/yatzy/expected-futures.generated.ts')
const pyPath = resolve(repoRoot, 'ml/yatzy/expected_futures_data.py')

const tsLines = [
  '/** AUTO-GENERATED — npm run compute:expected-futures */',
  "import type { Category } from './types'",
  '',
  'export type ExpectedFuturesTable = Partial<Record<Category, number>>',
  '',
  'export const EXPECTED_FUTURES_BY_GAME_TYPE: Record<string, ExpectedFuturesTable> = {',
]

for (const [id, table] of Object.entries(allData)) {
  tsLines.push(`  ${id}: {`)
  for (const [cat, val] of Object.entries(table)) {
    tsLines.push(`    ${cat}: ${val.toFixed(2)},`)
  }
  tsLines.push('  },')
}
tsLines.push('}')
tsLines.push('')

writeFileSync(tsPath, tsLines.join('\n'))

const pyLines = [
  '"""AUTO-GENERATED — npm run compute:expected-futures"""',
  '',
  'EXPECTED_FUTURES_BY_GAME_TYPE: dict[str, dict[str, float]] = {',
]

for (const [id, table] of Object.entries(allData)) {
  pyLines.push(`    "${id}": {`)
  for (const [cat, val] of Object.entries(table)) {
    pyLines.push(`        "${cat}": ${val.toFixed(2)},`)
  }
  pyLines.push('    },')
}
pyLines.push('}')
pyLines.push('')

writeFileSync(pyPath, pyLines.join('\n'))

console.log(`Wrote ${tsPath}`)
console.log(`Wrote ${pyPath}`)
