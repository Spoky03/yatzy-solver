/**
 * Export expert demonstration trajectories for Python ML training.
 * Uses the fast TypeScript exact solver (same labels as the web app).
 *
 * Usage: npx tsx scripts/export-ml-demos.ts [n_steps] [output.bin]
 * Default: 30000 steps → ml/data/demos.bin
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { solve } from '../src/lib/yatzy/solver.ts'
import { scoreCategory } from '../src/lib/yatzy/scoring.ts'
import {
  CATEGORIES,
  type Category,
  type DieValue,
  type Scorecard,
  upperSectionTotal,
} from '../src/lib/yatzy/types.ts'

const UPPER_BONUS_THRESHOLD = 63
import type { Recommendation } from '../src/lib/yatzy/solver.ts'

const OBS_DIM = 43
const NUM_CATEGORIES = 15
const NUM_KEEP = 32
const NUM_ACTIONS = 47

function encodeObs(
  dice: DieValue[],
  rollNumber: 1 | 2 | 3,
  scorecard: Scorecard,
): Float32Array {
  const out = new Float32Array(OBS_DIM)
  let i = 0
  const counts = [0, 0, 0, 0, 0, 0]
  for (const d of dice) counts[d - 1]++
  for (let f = 0; f < 6; f++) out[i++] = counts[f] / 5
  out[i + rollNumber - 1] = 1
  i += 3
  for (const cat of CATEGORIES) {
    if (scorecard[cat] !== undefined) {
      out[i] = 1
      out[i + NUM_CATEGORIES] = scorecard[cat]! / 50
    }
    i++
  }
  i += NUM_CATEGORIES
  const upper = upperSectionTotal(scorecard)
  out[i++] = upper / UPPER_BONUS_THRESHOLD
  out[i++] = Object.keys(scorecard).length / CATEGORIES.length
  out[i++] = (CATEGORIES.length - Object.keys(scorecard).length) / CATEGORIES.length
  out[i++] = upper >= UPPER_BONUS_THRESHOLD ? 1 : 0
  return out
}

function validActionMask(
  dice: DieValue[],
  rollNumber: number,
  scorecard: Scorecard,
): Uint8Array {
  const mask = new Uint8Array(NUM_ACTIONS)
  const open = CATEGORIES.filter((c) => scorecard[c] === undefined)
  if (rollNumber < 3) {
    for (let a = 0; a < NUM_KEEP; a++) mask[a] = 1
  }
  for (let i = 0; i < CATEGORIES.length; i++) {
    if (open.includes(CATEGORIES[i]!)) mask[NUM_KEEP + i] = 1
  }
  return mask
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

function rollDice(): DieValue[] {
  return Array.from({ length: 5 }, () => (1 + Math.floor(Math.random() * 6)) as DieValue)
}

function applyKeep(dice: DieValue[], action: number): DieValue[] {
  return dice.map((d, i) => ((action >> i) & 1 ? d : (1 + Math.floor(Math.random() * 6)) as DieValue))
}

function main() {
  const nSteps = parseInt(process.argv[2] ?? '30000', 10)
  const outPath = resolve(
    process.argv[3] ?? 'ml/data/demos.bin',
  )

  const obs = new Float32Array(nSteps * OBS_DIM)
  const actions = new Int32Array(nSteps)
  const masks = new Uint8Array(nSteps * NUM_ACTIONS)

  let dice = rollDice()
  let rollNumber: 1 | 2 | 3 = 1
  let scorecard: Scorecard = {}
  let step = 0
  const t0 = performance.now()
  const logEvery = Math.max(1000, Math.floor(nSteps / 10))

  while (step < nSteps) {
    const o = encodeObs(dice, rollNumber, scorecard)
    const m = validActionMask(dice, rollNumber, scorecard)
    const rec = solve(dice, rollNumber, scorecard)
    if (!rec) break

    obs.set(o, step * OBS_DIM)
    masks.set(m, step * NUM_ACTIONS)
    const action = recommendationToAction(rec)
    actions[step] = action
    step++
    if (step % logEvery === 0) {
      console.log(`  ${step}/${nSteps} steps (${((performance.now() - t0) / 1000).toFixed(1)}s)`)
    }

    if (action < NUM_KEEP) {
      dice = applyKeep(dice, action)
      rollNumber = Math.min(3, rollNumber + 1) as 1 | 2 | 3
    } else {
      const cat = CATEGORIES[action - NUM_KEEP] as Category
      scorecard = { ...scorecard, [cat]: scoreCategory(dice, cat) }
      if (Object.keys(scorecard).length >= CATEGORIES.length) {
        scorecard = {}
        rollNumber = 1
        dice = rollDice()
      } else {
        rollNumber = 1
        dice = rollDice()
      }
    }
  }

  mkdirSync(dirname(outPath), { recursive: true })
  const header = Buffer.alloc(12)
  header.write('YDMO', 0, 'ascii')
  header.writeUInt32LE(step, 4)
  header.writeUInt32LE(OBS_DIM, 8)

  const body = Buffer.concat([
    header,
    Buffer.from(obs.buffer, 0, step * OBS_DIM * 4),
    Buffer.from(actions.buffer, 0, step * 4),
    Buffer.from(masks.buffer, 0, step * NUM_ACTIONS),
  ])
  writeFileSync(outPath, body)

  const sec = ((performance.now() - t0) / 1000).toFixed(1)
  console.log(`Wrote ${step} steps to ${outPath} (${sec}s)`)
}

main()
