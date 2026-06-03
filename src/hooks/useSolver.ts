import { useCallback, useEffect, useState } from 'react'
import { solve, type Recommendation } from '@/lib/yatzy/solver'
import type { YatzyRules } from '@/lib/yatzy/rules'
import type { DieValue, Scorecard } from '@/lib/yatzy/types'

export function useSolver(
  dice: DieValue[],
  rollNumber: 1 | 2 | 3,
  scorecard: Scorecard,
  rules: YatzyRules,
) {
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null)
  const [computing, setComputing] = useState(false)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    if (!pending) return

    const id = setTimeout(() => {
      setRecommendation(solve(dice, rollNumber, scorecard, rules))
      setComputing(false)
      setPending(false)
    }, 0)

    return () => clearTimeout(id)
  }, [pending, dice, rollNumber, scorecard, rules])

  const runSolver = useCallback(() => {
    setComputing(true)
    setPending(true)
  }, [])

  const clearRecommendation = useCallback(() => {
    setRecommendation(null)
    setComputing(false)
    setPending(false)
  }, [])

  const showRecommendation = useCallback((rec: Recommendation | null) => {
    setRecommendation(rec)
    setComputing(false)
    setPending(false)
  }, [])

  return {
    recommendation,
    computing,
    runSolver,
    clearRecommendation,
    showRecommendation,
  }
}
