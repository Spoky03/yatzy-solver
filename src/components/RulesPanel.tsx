import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  DEFAULT_RULES,
  RULE_PRESETS,
  categoryCount,
  type YatzyRules,
} from '@/lib/yatzy/rules'
import { Settings2 } from 'lucide-react'
import { useMemo, useState } from 'react'

interface RulesPanelProps {
  rules: YatzyRules
  onRulesChange: (rules: YatzyRules) => void
  disabled?: boolean
}

function presetKeyForRules(rules: YatzyRules): string {
  for (const [key, preset] of Object.entries(RULE_PRESETS)) {
    if (
      preset.rules.upperBonusThreshold === rules.upperBonusThreshold &&
      preset.rules.upperBonusPoints === rules.upperBonusPoints &&
      preset.rules.includeOnePair === rules.includeOnePair &&
      preset.rules.includeTwoPairs === rules.includeTwoPairs
    ) {
      return key
    }
  }
  return 'custom'
}

export function RulesPanel({
  rules,
  onRulesChange,
  disabled,
}: RulesPanelProps) {
  const [open, setOpen] = useState(false)
  const preset = useMemo(() => presetKeyForRules(rules), [rules])
  const count = categoryCount(rules)

  function applyPreset(key: string) {
    const entry = RULE_PRESETS[key]
    if (entry) onRulesChange({ ...entry.rules })
  }

  function patch(partial: Partial<YatzyRules>) {
    onRulesChange({ ...rules, ...partial })
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Settings2 className="h-4 w-4" />
          Game rules
        </CardTitle>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setOpen((v) => !v)}
          disabled={disabled}
        >
          {open ? 'Hide' : 'Customize'}
        </Button>
      </CardHeader>
      {open && (
        <CardContent className="space-y-4 border-t border-border pt-4">
          <div className="space-y-2">
            <Label htmlFor="rules-preset">Preset</Label>
            <select
              id="rules-preset"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              value={preset}
              disabled={disabled}
              onChange={(e) => {
                const key = e.target.value
                if (key !== 'custom') applyPreset(key)
              }}
            >
              {Object.entries(RULE_PRESETS).map(([key, { label }]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
              {preset === 'custom' && (
                <option value="custom">Custom</option>
              )}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="bonus-points">Upper bonus points</Label>
            <select
              id="bonus-points"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              value={rules.upperBonusPoints}
              disabled={disabled}
              onChange={(e) =>
                patch({ upperBonusPoints: Number(e.target.value) })
              }
            >
              <option value={35}>35 points (classic)</option>
              <option value={50}>50 points (Nordic / some house rules)</option>
            </select>
            <p className="text-xs text-muted-foreground">
              Awarded when upper section total ≥ {rules.upperBonusThreshold}.
            </p>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
            <Label htmlFor="include-one-pair" className="cursor-pointer">
              One pair category
            </Label>
            <Switch
              id="include-one-pair"
              checked={rules.includeOnePair}
              disabled={disabled}
              onCheckedChange={(checked) =>
                patch({ includeOnePair: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
            <Label htmlFor="include-two-pairs" className="cursor-pointer">
              Two pairs category
            </Label>
            <Switch
              id="include-two-pairs"
              checked={rules.includeTwoPairs}
              disabled={disabled}
              onCheckedChange={(checked) =>
                patch({ includeTwoPairs: checked })
              }
            />
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={() => onRulesChange({ ...DEFAULT_RULES })}
            >
              Reset defaults
            </Button>
          </div>

          <p className="text-xs text-muted-foreground">
            {count} scoring categories active. Changing rules starts a new game.
          </p>
        </CardContent>
      )}
    </Card>
  )
}
