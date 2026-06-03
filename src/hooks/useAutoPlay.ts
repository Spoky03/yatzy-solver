import { useCallback, useEffect, useRef } from 'react'
import { solve, type Recommendation } from '@/lib/yatzy/solver'
import {
  availableCategories,
  type YatzyRules,
} from '@/lib/yatzy/rules'
import type { Category, DieValue, Scorecard } from '@/lib/yatzy/types'

const STEP_DELAY_MS = 500

function randomDie(): DieValue {
  return (Math.floor(Math.random() * 6) + 1) as DieValue
}

function randomDice(): DieValue[] {
  return Array.from({ length: 5 }, randomDie)
}

interface UseAutoPlayOptions {
  active: boolean
  dice: DieValue[]
  rollNumber: 1 | 2 | 3
  scorecard: Scorecard
  rules: YatzyRules
  isRolling: boolean
  onStop: () => void
  onSetDice: (dice: DieValue[]) => void
  onSetRollNumber: (n: 1 | 2 | 3) => void
  onSetKeptDice: (mask: boolean[]) => void
  onScore: (category: Category, score: number) => void
  onShowRecommendation: (rec: Recommendation | null) => void
  onClearRecommendation: () => void
  playRoll: (
    rollMask: boolean[],
    finalDice: DieValue[],
    onSetDice: (dice: DieValue[]) => void,
    onDone?: () => void,
  ) => void
}

export function useAutoPlay({
  active,
  dice,
  rollNumber,
  scorecard,
  rules,
  isRolling,
  onStop,
  onSetDice,
  onSetRollNumber,
  onSetKeptDice,
  onScore,
  onShowRecommendation,
  onClearRecommendation,
  playRoll,
}: UseAutoPlayOptions) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const activeRef = useRef(active)
  activeRef.current = active

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const schedule = useCallback(
    (fn: () => void, delay = STEP_DELAY_MS) => {
      clearTimer()
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        fn()
      }, delay)
    },
    [clearTimer],
  )

  const runStep = useCallback(() => {
    if (!activeRef.current || isRolling) return

    const open = availableCategories(scorecard, rules)
    if (open.length === 0) {
      onStop()
      return
    }

    const rec = solve(dice, rollNumber, scorecard, rules)
    onShowRecommendation(rec)

    if (!rec) {
      onStop()
      return
    }

    if (rec.kind === 'score') {
      onClearRecommendation()
      onScore(rec.category, rec.score)
      return
    }

    const mask = rec.keepMask
    onSetKeptDice([...mask])
    const rerollCount = mask.filter((k) => !k).length

    if (rerollCount === 0 || rollNumber >= 3) {
      onClearRecommendation()
      onScore(rec.targetCategory, rec.targetScore)
      return
    }

    onClearRecommendation()
    const final = dice.map((d, i) => (mask[i] ? d : randomDie()))
    const rollMask = mask.map((keep) => !keep)
    playRoll(rollMask, final, onSetDice, () => {
      onSetRollNumber(Math.min(3, rollNumber + 1) as 1 | 2 | 3)
    })
  }, [
    dice,
    rollNumber,
    scorecard,
    rules,
    isRolling,
    onStop,
    onSetDice,
    onSetRollNumber,
    onSetKeptDice,
    onScore,
    onShowRecommendation,
    onClearRecommendation,
    playRoll,
  ])

  const runStepRef = useRef(runStep)
  runStepRef.current = runStep

  useEffect(() => {
    if (!active) {
      clearTimer()
      return
    }
    if (isRolling) return

    schedule(() => runStepRef.current())
    return clearTimer
  }, [active, isRolling, dice, rollNumber, scorecard, rules, schedule, clearTimer])

  useEffect(() => clearTimer, [clearTimer])

  return { clearTimer }
}

export function startNewTurnRoll(
  playRoll: UseAutoPlayOptions['playRoll'],
  onSetDice: (dice: DieValue[]) => void,
  onSetRollNumber: (n: 1 | 2 | 3) => void,
  onClearKeeps: () => void,
) {
  onClearKeeps()
  playRoll(Array(5).fill(true), randomDice(), onSetDice, () => onSetRollNumber(1))
}
