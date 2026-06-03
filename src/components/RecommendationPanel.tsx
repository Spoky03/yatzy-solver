import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CATEGORY_LABELS } from '@/lib/yatzy/types'
import type { Recommendation } from '@/lib/yatzy/solver'
import { Sparkles } from 'lucide-react'

interface RecommendationPanelProps {
  recommendation: Recommendation | null
  computing?: boolean
  idle?: boolean
}

export function RecommendationPanel({
  recommendation,
  computing = false,
  idle = false,
}: RecommendationPanelProps) {
  if (computing) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-8 text-center text-muted-foreground">
          Calculating best move…
        </CardContent>
      </Card>
    )
  }

  if (idle) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-8 text-center text-muted-foreground">
          Set your dice and scorecard, then press{' '}
          <span className="font-medium text-foreground">Suggest best move</span>.
        </CardContent>
      </Card>
    )
  }

  if (!recommendation) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-8 text-center text-muted-foreground">
          All categories filled — game over.
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-accent/40 bg-accent/5">
      <CardHeader className="flex flex-row items-center gap-2">
        <Sparkles className="h-5 w-5 text-accent" />
        <CardTitle>Best move</CardTitle>
        <Badge variant="success">
          {recommendation.kind === 'keep' ? 'Reroll' : 'Score'}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-2">
        {recommendation.kind === 'keep' ? (
          <>
            <p className="text-lg font-semibold">{recommendation.explanation}</p>
            <p className="text-sm text-muted-foreground">
              Target category with current dice:{' '}
              <span className="font-semibold text-accent">
                {CATEGORY_LABELS[recommendation.targetCategory]}
              </span>{' '}
              ({recommendation.targetScore} pts). Estimated value after optimal play:{' '}
              <span className="font-mono font-semibold text-foreground">
                {recommendation.expectedValue}
              </span>
            </p>
          </>
        ) : (
          <>
            <p className="text-lg font-semibold">
              Score in{' '}
              <span className="text-accent">
                {CATEGORY_LABELS[recommendation.category]}
              </span>
            </p>
            <p className="text-sm text-muted-foreground">
              {recommendation.explanation} Strategic value:{' '}
              <span className="font-mono font-semibold text-foreground">
                {recommendation.value}
              </span>{' '}
              (raw score: {recommendation.score})
            </p>
          </>
        )}
      </CardContent>
    </Card>
  )
}
