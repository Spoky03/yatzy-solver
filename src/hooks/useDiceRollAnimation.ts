import { useCallback, useEffect, useRef, useState } from 'react'
import type { DieValue } from '@/lib/yatzy/types'

function randomDie(): DieValue {
  return (Math.floor(Math.random() * 6) + 1) as DieValue
}

const TICK_MS = 55
const TICKS = 7

export function useDiceRollAnimation() {
  const [rolling, setRolling] = useState<boolean[]>(() => Array(5).fill(false))
  const [isRolling, setIsRolling] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearTimers = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    intervalRef.current = null
    timeoutRef.current = null
  }, [])

  useEffect(() => clearTimers, [clearTimers])

  const playRoll = useCallback(
    (
      rollMask: boolean[],
      finalDice: DieValue[],
      onSetDice: (dice: DieValue[]) => void,
      onDone?: () => void,
    ) => {
      clearTimers()
      if (!rollMask.some(Boolean)) {
        onSetDice(finalDice)
        onDone?.()
        return
      }

      setRolling(rollMask)
      setIsRolling(true)

      let tick = 0
      intervalRef.current = setInterval(() => {
        tick++
        onSetDice(
          finalDice.map((face, i) => (rollMask[i] ? randomDie() : face)),
        )

        if (tick >= TICKS) {
          clearTimers()
          onSetDice(finalDice)
          timeoutRef.current = setTimeout(() => {
            setRolling(Array(5).fill(false))
            setIsRolling(false)
            onDone?.()
          }, 80)
        }
      }, TICK_MS)
    },
    [clearTimers],
  )

  return { rolling, isRolling, playRoll }
}
