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
  keepMask?: boolean[]
  onDieChange: (index: number, value: DieValue) => void
  onToggleKeep?: (index: number) => void
  highlightKeep?: boolean
}

export function DiceInput({
  dice,
  keepMask,
  onDieChange,
  onToggleKeep,
  highlightKeep = false,
}: DiceInputProps) {
  return (
    <div className="flex flex-wrap justify-center gap-4">
      {dice.map((value, index) => (
        <div key={index} className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleKeep?.(index)}
            className={cn(
              'relative flex h-20 w-20 items-center justify-center rounded-xl border-2 bg-card shadow-md transition-all',
              highlightKeep && keepMask?.[index]
                ? 'border-accent ring-2 ring-accent/40'
                : 'border-border hover:border-primary/50',
              onToggleKeep && 'cursor-pointer',
            )}
            disabled={!onToggleKeep}
          >
            <DieFace value={value} />
            {highlightKeep && keepMask?.[index] && (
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
              onClick={() => onDieChange(index, Math.max(1, value - 1) as DieValue)}
              disabled={value <= 1}
            >
              −
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={() => onDieChange(index, Math.min(6, value + 1) as DieValue)}
              disabled={value >= 6}
            >
              +
            </Button>
          </div>
        </div>
      ))}
    </div>
  )
}

function DieFace({ value }: { value: DieValue }) {
  const pattern = PIP_PATTERNS[value]
  return (
    <div className="grid h-12 w-12 grid-cols-3 grid-rows-3 gap-1 p-1">
      {pattern.flat().map((on, i) => (
        <div
          key={i}
          className={cn(
            'rounded-full',
            on ? 'bg-foreground' : 'bg-transparent',
          )}
        />
      ))}
    </div>
  )
}
