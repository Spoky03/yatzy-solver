import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { RulesPanel } from '@/components/RulesPanel'
import { startNewTurnRoll, useAutoPlay } from '@/hooks/useAutoPlay'
import { useDiceRollAnimation } from '@/hooks/useDiceRollAnimation'
import { useSolver } from '@/hooks/useSolver'
import { DiceInput } from '@/components/DiceInput'
import { RecommendationPanel } from '@/components/RecommendationPanel'
import { ScorecardPanel } from '@/components/ScorecardPanel'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useRules } from '@/context/RulesContext'
import { allCategoryScores, recommendedCategory } from '@/lib/yatzy/solver'
import {
  availableCategories,
  categoryCount,
  rulesEqual,
  sanitizeScorecard,
} from '@/lib/yatzy/rules'
import {
  type Category,
  type DieValue,
  emptyScorecard,
  type Scorecard,
} from '@/lib/yatzy/types'
import { Dices, Play, RotateCcw, Sparkles, Square } from 'lucide-react'

function randomDie(): DieValue {
  return (Math.floor(Math.random() * 6) + 1) as DieValue
}

function randomDice(): DieValue[] {
  return Array.from({ length: 5 }, randomDie)
}

export default function App() {
  const { rules, setRules } = useRules()
  const [dice, setDice] = useState<DieValue[]>([1, 2, 3, 4, 5])
  const [rollNumber, setRollNumber] = useState<1 | 2 | 3>(1)
  const [scorecard, setScorecard] = useState<Scorecard>(emptyScorecard)
  const [autoSuggest, setAutoSuggest] = useState(false)
  const [autoPlay, setAutoPlay] = useState(false)
  const [keptDice, setKeptDice] = useState<boolean[]>(() =>
    Array(5).fill(false),
  )
  const prevRulesRef = useRef(rules)

  const {
    recommendation,
    computing,
    runSolver,
    clearRecommendation,
    showRecommendation,
  } = useSolver(dice, rollNumber, scorecard, rules)
  const { rolling, isRolling, playRoll } = useDiceRollAnimation()

  const clearKeeps = useCallback(() => {
    setKeptDice(Array(5).fill(false))
  }, [])

  const resetGameState = useCallback(() => {
    setAutoPlay(false)
    clearRecommendation()
    clearKeeps()
    setRollNumber(1)
    setScorecard(emptyScorecard())
    setDice(randomDice())
  }, [clearRecommendation, clearKeeps])

  useEffect(() => {
    if (rulesEqual(prevRulesRef.current, rules)) return
    prevRulesRef.current = rules
    resetGameState()
  }, [rules, resetGameState])

  const handleRulesChange = useCallback(
    (next: typeof rules) => {
      if (rulesEqual(rules, next)) return
      setScorecard((prev) => sanitizeScorecard(prev, next))
      setRules(next)
    },
    [rules, setRules],
  )

  const handleAutoScore = useCallback(
    (category: Category, score: number) => {
      clearRecommendation()
      setScorecard((prev) => {
        const next = { ...prev, [category]: score }
        const openLeft = availableCategories(next, rules).length
        if (openLeft === 0) {
          queueMicrotask(() => setAutoPlay(false))
        } else {
          queueMicrotask(() =>
            startNewTurnRoll(playRoll, setDice, setRollNumber, clearKeeps),
          )
        }
        return next
      })
    },
    [clearRecommendation, playRoll, clearKeeps, rules],
  )

  useAutoPlay({
    active: autoPlay,
    dice,
    rollNumber,
    scorecard,
    rules,
    isRolling,
    onStop: () => setAutoPlay(false),
    onSetDice: setDice,
    onSetRollNumber: setRollNumber,
    onSetKeptDice: setKeptDice,
    onScore: handleAutoScore,
    onShowRecommendation: showRecommendation,
    onClearRecommendation: clearRecommendation,
    playRoll,
  })

  const maybeAutoSuggest = useCallback(() => {
    if (autoSuggest && availableCategories(scorecard, rules).length > 0) {
      runSolver()
    }
  }, [autoSuggest, scorecard, runSolver, rules])

  const previews = useMemo(() => {
    const rows = allCategoryScores(dice, scorecard, rules)
    return Object.fromEntries(
      rows.filter((r) => r.available).map((r) => [r.category, r.score]),
    ) as Partial<Record<Category, number>>
  }, [dice, scorecard, rules])

  const suggestedKeepMask =
    recommendation?.kind === 'keep' ? recommendation.keepMask : undefined

  const highlightedCategory = recommendedCategory(recommendation)

  const canPickKeeps = rollNumber < 3 && !isRolling && !autoPlay
  const controlsDisabled = autoPlay || isRolling

  function setDie(index: number, value: DieValue) {
    clearRecommendation()
    setDice((prev) => prev.map((d, i) => (i === index ? value : d)))
  }

  function toggleKeep(index: number) {
    if (!canPickKeeps) return
    setKeptDice((prev) => prev.map((kept, i) => (i === index ? !kept : kept)))
  }

  function applySuggestedKeeps() {
    if (suggestedKeepMask) {
      setKeptDice([...suggestedKeepMask])
    }
  }

  function rollDice() {
    if (rollNumber >= 3 || isRolling || autoPlay) return
    clearRecommendation()
    const rollMask = keptDice.map((keep) => !keep)
    const final = dice.map((d, i) => (keptDice[i] ? d : randomDie()))
    playRoll(rollMask, final, setDice, () => {
      setRollNumber((r) => Math.min(3, r + 1) as 1 | 2 | 3)
      maybeAutoSuggest()
    })
  }

  function newTurn() {
    if (isRolling || autoPlay) return
    clearRecommendation()
    clearKeeps()
    const final = randomDice()
    playRoll(Array(5).fill(true), final, setDice, () => {
      setRollNumber(1)
      maybeAutoSuggest()
    })
  }

  function resetGame() {
    if (isRolling) return
    resetGameState()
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

  const openCount = availableCategories(scorecard, rules).length
  const totalCategories = categoryCount(rules)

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
          <RulesPanel
            rules={rules}
            onRulesChange={handleRulesChange}
            disabled={autoPlay || isRolling}
          />

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Current roll</CardTitle>
              <Badge variant="secondary">
                Roll {rollNumber} of 3 · {openCount} of {totalCategories}{' '}
                categories left
              </Badge>
            </CardHeader>
            <CardContent className="space-y-6">
              <DiceInput
                dice={dice}
                keptMask={keptDice}
                suggestedKeepMask={suggestedKeepMask}
                rolling={rolling}
                canToggleKeep={canPickKeeps}
                onDieChange={setDie}
                onToggleKeep={toggleKeep}
              />
              {canPickKeeps && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearKeeps}
                    disabled={!keptDice.some(Boolean)}
                  >
                    Clear keeps
                  </Button>
                  {suggestedKeepMask && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={applySuggestedKeeps}
                    >
                      Use suggestion
                    </Button>
                  )}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-center gap-4">
                <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/50 px-3 py-2">
                  <Switch
                    id="auto-suggest"
                    checked={autoSuggest}
                    disabled={autoPlay}
                    onCheckedChange={(checked) => {
                      setAutoSuggest(checked)
                      if (
                        checked &&
                        availableCategories(scorecard, rules).length > 0
                      ) {
                        runSolver()
                      }
                    }}
                  />
                  <Label
                    htmlFor="auto-suggest"
                    className="flex cursor-pointer items-center gap-1.5"
                  >
                    <Sparkles className="h-4 w-4 text-muted-foreground" />
                    Auto suggest
                  </Label>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/50 px-3 py-2">
                  <Switch
                    id="auto-play"
                    checked={autoPlay}
                    disabled={isRolling || openCount === 0}
                    onCheckedChange={(checked) => {
                      setAutoPlay(checked)
                      if (checked) setAutoSuggest(true)
                    }}
                  />
                  <Label
                    htmlFor="auto-play"
                    className="flex cursor-pointer items-center gap-1.5"
                  >
                    {autoPlay ? (
                      <Square className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <Play className="h-4 w-4 text-muted-foreground" />
                    )}
                    Auto play
                  </Label>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-8">
                <Button
                  onClick={rollDice}
                  disabled={rollNumber >= 3 || controlsDisabled}
                >
                  Roll dice
                </Button>
                <Button
                  onClick={runSolver}
                  disabled={computing || autoPlay}
                  variant="secondary"
                >
                  Suggest best move
                </Button>

                <Button
                  variant="outline"
                  onClick={newTurn}
                  disabled={controlsDisabled}
                >
                  New turn (roll 1)
                </Button>
                <Button
                  variant="outline"
                  disabled={controlsDisabled}
                  onClick={() => {
                    clearRecommendation()
                    clearKeeps()
                    const final = randomDice()
                    playRoll(Array(5).fill(true), final, setDice)
                  }}
                >
                  Randomize
                </Button>
              </div>
              {autoPlay && (
                <p className="text-center text-xs font-medium text-accent">
                  Auto play running — solver drives keeps, rolls, and scoring.
                </p>
              )}
              {canPickKeeps && (
                <p className="text-center text-xs text-muted-foreground">
                  Click dice to keep them before rolling.
                  {suggestedKeepMask && (
                    <> Dashed border = solver suggestion · ✓ = kept by you.</>
                  )}
                </p>
              )}
            </CardContent>
          </Card>

          <RecommendationPanel
            recommendation={recommendation}
            computing={computing}
            idle={
              !recommendation &&
              !computing &&
              openCount > 0 &&
              !autoSuggest &&
              !autoPlay
            }
          />
        </div>

        <ScorecardPanel
          scorecard={scorecard}
          rules={rules}
          previewScores={previews}
          recommendedCategory={highlightedCategory}
          onSetScore={setScore}
        />
      </main>
    </div>
  )
}
