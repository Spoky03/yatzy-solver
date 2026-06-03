import { useMemo, useState } from 'react'
import { useSolver } from '@/hooks/useSolver'
import { DiceInput } from '@/components/DiceInput'
import { RecommendationPanel } from '@/components/RecommendationPanel'
import { ScorecardPanel } from '@/components/ScorecardPanel'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { allCategoryScores } from '@/lib/yatzy/solver'
import {
  availableCategories,
  type Category,
  type DieValue,
  emptyScorecard,
  type Scorecard,
} from '@/lib/yatzy/types'
import { Dices, RotateCcw } from 'lucide-react'

function randomDie(): DieValue {
  return (Math.floor(Math.random() * 6) + 1) as DieValue
}

function randomDice(): DieValue[] {
  return Array.from({ length: 5 }, randomDie)
}

export default function App() {
  const [dice, setDice] = useState<DieValue[]>([1, 2, 3, 4, 5])
  const [rollNumber, setRollNumber] = useState<1 | 2 | 3>(1)
  const [scorecard, setScorecard] = useState<Scorecard>(emptyScorecard)

  const { recommendation, computing, runSolver, clearRecommendation } =
    useSolver(dice, rollNumber, scorecard)

  const previews = useMemo(() => {
    const rows = allCategoryScores(dice, scorecard)
    return Object.fromEntries(
      rows.filter((r) => r.available).map((r) => [r.category, r.score]),
    ) as Partial<Record<Category, number>>
  }, [dice, scorecard])

  const keepMask =
    recommendation?.kind === 'keep' ? recommendation.keepMask : undefined

  const recommendedCategory =
    recommendation?.kind === 'score' ? recommendation.category : undefined

  function setDie(index: number, value: DieValue) {
    clearRecommendation()
    setDice((prev) => prev.map((d, i) => (i === index ? value : d)))
  }

  function rollDice() {
    if (rollNumber >= 3) return
    clearRecommendation()
    const mask = keepMask ?? Array(5).fill(false)
    setDice((prev) =>
      prev.map((d, i) => (mask[i] ? d : randomDie())),
    )
    setRollNumber((r) => Math.min(3, r + 1) as 1 | 2 | 3)
  }

  function newTurn() {
    clearRecommendation()
    setDice(randomDice())
    setRollNumber(1)
  }

  function resetGame() {
    clearRecommendation()
    setDice(randomDice())
    setRollNumber(1)
    setScorecard(emptyScorecard())
  }

  function setScore(category: Category, score: number | undefined) {
    clearRecommendation()
    setScorecard((prev) => {
      const next = { ...prev }
      if (score === undefined) {
        delete next[category]
      } else {
        next[category] = score
      }
      return next
    })
    if (score !== undefined) {
      newTurn()
    }
  }

  const openCount = availableCategories(scorecard).length

  return (
    <div className="min-h-svh bg-background">
      <header className="border-b border-border bg-card/50 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <Dices className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-xl font-bold tracking-tight">Yatzy Solver</h1>
              <p className="text-sm text-muted-foreground">
                Optimal dice keeps and scoring suggestions
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={resetGame}>
            <RotateCcw className="h-4 w-4" />
            New game
          </Button>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-6 px-4 py-8 lg:grid-cols-2">
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Current roll</CardTitle>
              <Badge variant="secondary">
                Roll {rollNumber} of 3 · {openCount} categories left
              </Badge>
            </CardHeader>
            <CardContent className="space-y-6">
              <DiceInput
                dice={dice}
                keepMask={keepMask}
                onDieChange={setDie}
                highlightKeep={recommendation?.kind === 'keep'}
              />
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={runSolver} disabled={computing}>
                  Suggest best move
                </Button>
                <Button onClick={rollDice} disabled={rollNumber >= 3}>
                  Roll dice
                </Button>
                <Button variant="secondary" onClick={newTurn}>
                  New turn (roll 1)
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    clearRecommendation()
                    setDice(randomDice())
                  }}
                >
                  Randomize
                </Button>
              </div>
              {recommendation?.kind === 'keep' && (
                <p className="text-center text-xs text-muted-foreground">
                  Highlighted dice are recommended to keep before rolling.
                </p>
              )}
            </CardContent>
          </Card>

          <RecommendationPanel
            recommendation={recommendation}
            computing={computing}
            idle={!recommendation && !computing && openCount > 0}
          />
        </div>

        <ScorecardPanel
          scorecard={scorecard}
          previewScores={previews}
          recommendedCategory={recommendedCategory}
          onSetScore={setScore}
        />
      </main>
    </div>
  )
}
