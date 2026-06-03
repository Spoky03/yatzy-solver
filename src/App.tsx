import { useCallback, useMemo, useState } from "react";
import { useDiceRollAnimation } from "@/hooks/useDiceRollAnimation";
import { useSolver } from "@/hooks/useSolver";
import { DiceInput } from "@/components/DiceInput";
import { RecommendationPanel } from "@/components/RecommendationPanel";
import { ScorecardPanel } from "@/components/ScorecardPanel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { allCategoryScores, recommendedCategory } from "@/lib/yatzy/solver";
import {
  availableCategories,
  type Category,
  type DieValue,
  emptyScorecard,
  type Scorecard,
} from "@/lib/yatzy/types";
import { Dices, RotateCcw, Sparkles } from "lucide-react";

function randomDie(): DieValue {
  return (Math.floor(Math.random() * 6) + 1) as DieValue;
}

function randomDice(): DieValue[] {
  return Array.from({ length: 5 }, randomDie);
}

export default function App() {
  const [dice, setDice] = useState<DieValue[]>([1, 2, 3, 4, 5]);
  const [rollNumber, setRollNumber] = useState<1 | 2 | 3>(1);
  const [scorecard, setScorecard] = useState<Scorecard>(emptyScorecard);
  const [autoSuggest, setAutoSuggest] = useState(false);
  const [keptDice, setKeptDice] = useState<boolean[]>(() =>
    Array(5).fill(false),
  );

  const { recommendation, computing, runSolver, clearRecommendation } =
    useSolver(dice, rollNumber, scorecard);
  const { rolling, isRolling, playRoll } = useDiceRollAnimation();

  const maybeAutoSuggest = useCallback(() => {
    if (autoSuggest && availableCategories(scorecard).length > 0) {
      runSolver();
    }
  }, [autoSuggest, scorecard, runSolver]);

  const previews = useMemo(() => {
    const rows = allCategoryScores(dice, scorecard);
    return Object.fromEntries(
      rows.filter((r) => r.available).map((r) => [r.category, r.score]),
    ) as Partial<Record<Category, number>>;
  }, [dice, scorecard]);

  const suggestedKeepMask =
    recommendation?.kind === "keep" ? recommendation.keepMask : undefined;

  const highlightedCategory = recommendedCategory(recommendation);

  const canPickKeeps = rollNumber < 3 && !isRolling;

  function setDie(index: number, value: DieValue) {
    clearRecommendation();
    setDice((prev) => prev.map((d, i) => (i === index ? value : d)));
  }

  function toggleKeep(index: number) {
    if (!canPickKeeps) return;
    setKeptDice((prev) => prev.map((kept, i) => (i === index ? !kept : kept)));
  }

  function clearKeeps() {
    setKeptDice(Array(5).fill(false));
  }

  function applySuggestedKeeps() {
    if (suggestedKeepMask) {
      setKeptDice([...suggestedKeepMask]);
    }
  }

  function rollDice() {
    if (rollNumber >= 3 || isRolling) return;
    clearRecommendation();
    const rollMask = keptDice.map((keep) => !keep);
    const final = dice.map((d, i) => (keptDice[i] ? d : randomDie()));
    playRoll(rollMask, final, setDice, () => {
      setRollNumber((r) => Math.min(3, r + 1) as 1 | 2 | 3);
      maybeAutoSuggest();
    });
  }

  function newTurn() {
    if (isRolling) return;
    clearRecommendation();
    clearKeeps();
    const final = randomDice();
    playRoll(Array(5).fill(true), final, setDice, () => {
      setRollNumber(1);
      maybeAutoSuggest();
    });
  }

  function resetGame() {
    if (isRolling) return;
    clearRecommendation();
    clearKeeps();
    const final = randomDice();
    playRoll(Array(5).fill(true), final, setDice, () => {
      setRollNumber(1);
      setScorecard(emptyScorecard());
    });
  }

  function setScore(category: Category, score: number | undefined) {
    clearRecommendation();
    setScorecard((prev) => {
      const next = { ...prev };
      if (score === undefined) {
        delete next[category];
      } else {
        next[category] = score;
      }
      return next;
    });
    if (score !== undefined) {
      newTurn();
    }
  }

  const openCount = availableCategories(scorecard).length;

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
              <div className="flex items-center justify-center gap-2 rounded-lg border border-border bg-secondary/50 px-3 py-2">
                <Switch
                  id="auto-suggest"
                  checked={autoSuggest}
                  onCheckedChange={(checked) => {
                    setAutoSuggest(checked);
                    if (checked && availableCategories(scorecard).length > 0) {
                      runSolver();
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
              <div className="grid grid-cols-2 gap-8">
                <Button
                  onClick={rollDice}
                  disabled={rollNumber >= 3 || isRolling}
                >
                  Roll dice
                </Button>
                <Button
                  onClick={runSolver}
                  disabled={computing}
                  variant="secondary"
                >
                  Suggest best move
                </Button>

                <Button
                  variant="outline"
                  onClick={newTurn}
                  disabled={isRolling}
                >
                  New turn (roll 1)
                </Button>
                <Button
                  variant="outline"
                  disabled={isRolling}
                  onClick={() => {
                    clearRecommendation();
                    clearKeeps();
                    const final = randomDice();
                    playRoll(Array(5).fill(true), final, setDice);
                  }}
                >
                  Randomize
                </Button>
                <Button variant="outline" onClick={console.log('auto play')} className="col-span-2">
                  Auto play
                </Button>
              </div>
              <div></div>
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
              !recommendation && !computing && openCount > 0 && !autoSuggest
            }
          />
        </div>

        <ScorecardPanel
          scorecard={scorecard}
          previewScores={previews}
          recommendedCategory={highlightedCategory}
          onSetScore={setScore}
        />
      </main>
    </div>
  );
}
