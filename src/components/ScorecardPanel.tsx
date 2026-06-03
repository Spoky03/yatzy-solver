import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import {
  getLowerCategories,
  grandTotal,
  UPPER_CATEGORIES,
  upperBonus,
  upperSectionTotal,
  type YatzyRules,
} from '@/lib/yatzy/rules'
import {
  CATEGORY_LABELS,
  type Category,
  type Scorecard,
} from '@/lib/yatzy/types'

interface ScorecardPanelProps {
  scorecard: Scorecard
  rules: YatzyRules
  previewScores?: Partial<Record<Category, number>>
  recommendedCategory?: Category
  onSetScore: (category: Category, score: number | undefined) => void
}

export function ScorecardPanel({
  scorecard,
  rules,
  previewScores,
  recommendedCategory,
  onSetScore,
}: ScorecardPanelProps) {
  const upperTotal = upperSectionTotal(scorecard)
  const bonus = upperBonus(scorecard, rules)
  const lowerCategories = getLowerCategories(rules)
  const total = grandTotal(scorecard, rules)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Scorecard</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Section
          title="Upper section"
          categories={UPPER_CATEGORIES}
          scorecard={scorecard}
          previewScores={previewScores}
          recommendedCategory={recommendedCategory}
          onSetScore={onSetScore}
        />
        <div className="flex justify-between rounded-md bg-secondary px-3 py-2 text-sm">
          <span>Upper total</span>
          <span className="font-mono font-semibold">
            {upperTotal} / {rules.upperBonusThreshold}
          </span>
        </div>
        <div className="flex justify-between rounded-md bg-secondary px-3 py-2 text-sm">
          <span>
            Bonus ({rules.upperBonusPoints} if ≥{rules.upperBonusThreshold})
          </span>
          <span className="font-mono font-semibold">{bonus}</span>
        </div>
        <Section
          title="Lower section"
          categories={lowerCategories}
          scorecard={scorecard}
          previewScores={previewScores}
          recommendedCategory={recommendedCategory}
          onSetScore={onSetScore}
        />
        <div className="flex justify-between border-t border-border pt-3 text-sm font-semibold">
          <span>Grand total</span>
          <span className="font-mono">{total}</span>
        </div>
      </CardContent>
    </Card>
  )
}

function Section({
  title,
  categories,
  scorecard,
  previewScores,
  recommendedCategory,
  onSetScore,
}: {
  title: string
  categories: Category[]
  scorecard: Scorecard
  previewScores?: Partial<Record<Category, number>>
  recommendedCategory?: Category
  onSetScore: (category: Category, score: number | undefined) => void
}) {
  return (
    <div>
      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h4>
      <ul className="space-y-1">
        {categories.map((category) => {
          const filled = scorecard[category] !== undefined
          const preview = previewScores?.[category]
          const isRecommended = recommendedCategory === category

          return (
            <li
              key={category}
              className={cn(
                'flex items-center justify-between rounded-md px-2 py-1.5 text-sm',
                isRecommended && 'bg-accent/15 ring-1 ring-accent',
                filled && 'opacity-70',
              )}
            >
              <span>{CATEGORY_LABELS[category]}</span>
              <div className="flex items-center gap-2">
                {!filled && preview !== undefined && (
                  <span className="text-xs text-muted-foreground">
                    → {preview}
                  </span>
                )}
                {filled ? (
                  <button
                    type="button"
                    className="font-mono font-semibold hover:text-destructive"
                    onClick={() => onSetScore(category, undefined)}
                    title="Clear"
                  >
                    {scorecard[category]}
                  </button>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => onSetScore(category, preview ?? 0)}
                  >
                    fill
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
