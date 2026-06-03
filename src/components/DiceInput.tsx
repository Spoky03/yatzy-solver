import { cn } from '@/lib/utils'
import type { DieValue } from '@/lib/yatzy/types'
import { Button } from '@/components/ui/button'

const PIP_PATTERNS: Record<DieValue, boolean[][]> = {
  1: [[false, false, false], [false, true, false], [false, false, false]],
  2: [[true, false, false], [false, false, false], [false, false, true]],
  3: [[true, false, false], [false, true, false], [false, false, true]],
  4: [[true, false, true], [false, false, false], [true, false, true]],
  5: [[true, false, true], [false, true, false], [true, false, true]],
  6: [[true, false, true], [true, false, true], [true, false, true]],
}

interface DiceInputProps {
  dice: DieValue[]
  /** Dice the player chose to keep before the next roll. */
  keptMask: boolean[]
  /** Solver suggestion (shown when different from keptMask). */
  suggestedKeepMask?: boolean[]
  rolling?: boolean[]
  canToggleKeep?: boolean
  onDieChange: (index: number, value: DieValue) => void
  onToggleKeep: (index: number) => void
}

export function DiceInput({
  dice,
  keptMask,
  suggestedKeepMask,
  rolling = [],
  canToggleKeep = false,
  onDieChange,
  onToggleKeep,
}: DiceInputProps) {
  return (
    <div className="flex flex-wrap justify-center gap-4">
      {dice.map((value, index) => {
        const isKept = keptMask[index]
        const isSuggested = suggestedKeepMask?.[index] ?? false
        const showSuggestionHint = isSuggested && !isKept

        return (
          <div key={index} className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => canToggleKeep && !rolling[index] && onToggleKeep(index)}
              className={cn(
                'relative flex h-20 w-20 items-center justify-center rounded-xl border-2 bg-card shadow-md transition-colors',
                rolling[index] && 'animate-dice-roll',
                isKept && 'border-accent ring-2 ring-accent/40',
                showSuggestionHint &&
                  'border-primary/70 ring-2 ring-primary/30 ring-dashed',
                !isKept &&
                  !showSuggestionHint &&
                  'border-border hover:border-primary/50',
                canToggleKeep && !rolling[index] && 'cursor-pointer',
              )}
              disabled={!canToggleKeep || rolling[index]}
              aria-pressed={isKept}
              aria-label={`Die ${index + 1}, value ${value}${isKept ? ', kept' : ''}`}
            >
              <DieFace value={value} rolling={rolling[index]} />
              {isKept && !rolling[index] && (
                <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-accent-foreground">
                  ✓
                </span>
              )}
            </button>
            <div className="flex gap-1">
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7"
                onClick={() =>
                  onDieChange(index, Math.max(1, value - 1) as DieValue)
                }
                disabled={value <= 1 || rolling[index]}
              >
                −
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7"
                onClick={() =>
                  onDieChange(index, Math.min(6, value + 1) as DieValue)
                }
                disabled={value >= 6 || rolling[index]}
              >
                +
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function DieFace({ value, rolling }: { value: DieValue; rolling?: boolean }) {
  const pattern = PIP_PATTERNS[value]
  return (
    <div
      className={cn(
        'grid h-12 w-12 grid-cols-3 grid-rows-3 gap-1 p-1',
        rolling && 'opacity-90',
      )}
    >
      {pattern.flat().map((on, i) => (
        <div
          key={`${value}-${i}`}
          className={cn(
            'rounded-full transition-transform duration-150',
            on ? 'bg-foreground' : 'bg-transparent',
            on && rolling && 'animate-pip-tumble',
          )}
        />
      ))}
    </div>
  )
}
