"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  CheckCircle2,
  Play,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { Exercise, SrsCatalog } from "@aleng/content";
import { gradeExercise, type GradeResult } from "@aleng/core";
import {
  resolveGuestMistake,
  type AccentPref,
} from "@/lib/progress/guest-store";
import { getErrorTagLabel } from "@/features/lesson/error-tag-labels";
import { MultipleChoiceExercise } from "@/features/lesson/exercises/multiple-choice";
import { TokenBuilderExercise } from "@/features/lesson/exercises/token-builder";
import { FillBlankExercise } from "@/features/lesson/exercises/fill-blank";
import { TranslateExercise } from "@/features/lesson/exercises/translate";
import { MatchPairsExercise } from "@/features/lesson/exercises/match-pairs";
import { resolveMistakeAction } from "./actions";
import type { MistakeRecord } from "./types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface MistakesPracticeProps {
  mistakes: MistakeRecord[];
  catalog: SrsCatalog;
  accent: AccentPref;
  isAuthenticated: boolean;
  onMistakeResolved: (exerciseId: string) => void;
}

function hasAnswer(exercise: Exercise, answer: unknown): boolean {
  switch (exercise.kind) {
    case "multiple_choice":
    case "listen_select":
      return (
        typeof answer === "number" ||
        (typeof answer === "string" && answer.trim().length > 0)
      );
    case "word_bank":
    case "reorder_sentence":
      return Array.isArray(answer) && answer.length > 0;
    case "fill_blank":
    case "translate_sq_en":
    case "translate_en_sq":
      return typeof answer === "string" && answer.trim().length > 0;
    case "match_pairs":
      return (
        Boolean(answer) &&
        typeof answer === "object" &&
        !Array.isArray(answer) &&
        Object.keys(answer as Record<string, string>).length ===
          exercise.pairs.length
      );
  }
}

export function MistakesPractice({
  mistakes,
  catalog,
  accent,
  isAuthenticated,
  onMistakeResolved,
}: MistakesPracticeProps) {
  const [practicing, setPracticing] = useState(false);
  const [queueIndex, setQueueIndex] = useState(0);
  const [userAnswer, setUserAnswer] = useState<unknown>(null);
  const [gradeResult, setGradeResult] = useState<GradeResult | null>(null);
  const [attemptKey, setAttemptKey] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [earnedXp, setEarnedXp] = useState(0);

  const unresolved = useMemo(
    () => mistakes.filter((m) => !m.resolved),
    [mistakes]
  );

  const tagCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of unresolved) {
      map.set(m.errorTag, (map.get(m.errorTag) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [unresolved]);

  const uniqueExercises = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{
      exerciseId: string;
      lessonTitleSq: string;
      exercise: Exercise;
    }> = [];
    for (const m of unresolved) {
      if (seen.has(m.exerciseId)) continue;
      const entry = catalog.exercisesById[m.exerciseId];
      if (!entry) continue;
      seen.add(m.exerciseId);
      list.push({
        exerciseId: m.exerciseId,
        lessonTitleSq: entry.lessonTitleSq,
        exercise: entry.exercise,
      });
    }
    return list;
  }, [unresolved, catalog]);

  if (uniqueExercises.length === 0) {
    return (
      <Card className="border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/20">
        <CardHeader>
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold text-sm">
            <CheckCircle2 className="h-5 w-5" />
            Pastër!
          </div>
          <CardTitle className="text-lg">
            Nuk ke asnjë gabim të pazgjidhur
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>
            Sa herë që gabon në një ushtrim gjatë mësimeve, ai ruhet këtu me
            etiketën përkatëse të shqipfolësve që ta rikuperosh më vonë.
          </p>
          {earnedXp > 0 && (
            <p className="font-semibold text-emerald-700 dark:text-emerald-400">
              +{earnedXp} XP fituar nga zgjidhja e gabimeve!
            </p>
          )}
        </CardContent>
      </Card>
    );
  }

  if (!practicing) {
    return (
      <div className="space-y-4">
        {tagCounts.length > 0 && (
          <Card className="border-border/70">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                Fokusi sipas gabimeve të tua
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {tagCounts.map(([tag, count]) => (
                <Badge
                  key={tag}
                  variant="outline"
                  className="border-rose-500/40 bg-rose-50 text-rose-800 dark:bg-rose-500/15 dark:text-rose-200 text-xs py-1"
                >
                  {tag === "GENERAL" ? "Përsëritje e përgjithshme" : getErrorTagLabel(tag)} × {count}
                </Badge>
              ))}
            </CardContent>
          </Card>
        )}

        <Button
          type="button"
          onClick={() => {
            setPracticing(true);
            setQueueIndex(0);
            setUserAnswer(null);
            setGradeResult(null);
          }}
          className="w-full h-12 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold text-base"
        >
          <Play className="mr-2 h-4 w-4 fill-current" />
          Ushtro gabimet ({uniqueExercises.length})
        </Button>

        <div className="space-y-2">
          {uniqueExercises.map((item) => {
            const promptText =
              "promptSq" in item.exercise
                ? item.exercise.promptSq
                : item.exercise.promptEn;
            return (
              <Card key={item.exerciseId} className="border-border/60">
                <CardContent className="p-3.5 space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {item.lessonTitleSq}
                  </p>
                  <p className="text-sm font-semibold">{promptText}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  const activeItem = uniqueExercises[queueIndex] ?? uniqueExercises[0]!;
  const currentExercise = activeItem.exercise;

  const handleCheck = () => {
    if (!hasAnswer(currentExercise, userAnswer) || gradeResult) return;
    const result = gradeExercise(currentExercise, userAnswer);
    setGradeResult(result);
  };

  const handleNext = async () => {
    if (!gradeResult) return;

    if (gradeResult.correct) {
      setIsSaving(true);
      try {
        if (isAuthenticated) {
          await resolveMistakeAction({ exerciseId: activeItem.exerciseId });
        } else {
          resolveGuestMistake(activeItem.exerciseId);
        }
        setEarnedXp((x) => x + 3);
        onMistakeResolved(activeItem.exerciseId);
        setQueueIndex(0);
        setUserAnswer(null);
        setGradeResult(null);
        setAttemptKey((k) => k + 1);
        if (uniqueExercises.length <= 1) {
          setPracticing(false);
        }
      } finally {
        setIsSaving(false);
      }
    } else {
      // Retry the same exercise cleanly
      setUserAnswer(null);
      setGradeResult(null);
      setAttemptKey((k) => k + 1);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="font-semibold text-rose-700 dark:text-rose-400">
          Rikuperim gabimi • {uniqueExercises.length} të mbetura
        </span>
        <button
          type="button"
          onClick={() => setPracticing(false)}
          className="font-semibold hover:text-foreground"
        >
          Mbylle
        </button>
      </div>

      <Card className="border-border/70">
        <CardContent className="p-4 sm:p-5">
          {currentExercise.kind === "multiple_choice" ||
          currentExercise.kind === "listen_select" ? (
            <MultipleChoiceExercise
              key={`${currentExercise.id}-${attemptKey}`}
              exercise={currentExercise}
              accent={accent}
              attempt={attemptKey + 1}
              selectedAnswer={
                typeof userAnswer === "string" || typeof userAnswer === "number"
                  ? userAnswer
                  : null
              }
              disabled={Boolean(gradeResult)}
              isChecked={Boolean(gradeResult)}
              onSelect={(optionText) => setUserAnswer(optionText)}
            />
          ) : currentExercise.kind === "word_bank" ||
            currentExercise.kind === "reorder_sentence" ? (
            <TokenBuilderExercise
              key={`${currentExercise.id}-${attemptKey}`}
              exercise={currentExercise}
              disabled={Boolean(gradeResult)}
              onChange={(tokens) => setUserAnswer(tokens)}
            />
          ) : currentExercise.kind === "fill_blank" ? (
            <FillBlankExercise
              key={`${currentExercise.id}-${attemptKey}`}
              exercise={currentExercise}
              value={typeof userAnswer === "string" ? userAnswer : ""}
              disabled={Boolean(gradeResult)}
              onChange={(val) => setUserAnswer(val)}
              onSubmit={handleCheck}
            />
          ) : currentExercise.kind === "translate_sq_en" ||
            currentExercise.kind === "translate_en_sq" ? (
            <TranslateExercise
              key={`${currentExercise.id}-${attemptKey}`}
              exercise={currentExercise}
              accent={accent}
              value={typeof userAnswer === "string" ? userAnswer : ""}
              disabled={Boolean(gradeResult)}
              onChange={(val) => setUserAnswer(val)}
              onSubmit={handleCheck}
            />
          ) : (
            <MatchPairsExercise
              key={`${currentExercise.id}-${attemptKey}`}
              exercise={currentExercise}
              disabled={Boolean(gradeResult)}
              onChange={(mapping) => setUserAnswer(mapping)}
            />
          )}
        </CardContent>
      </Card>

      <AnimatePresence mode="wait">
        {!gradeResult ? (
          <motion.div
            key="check"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <Button
              type="button"
              disabled={!hasAnswer(currentExercise, userAnswer)}
              onClick={handleCheck}
              className="w-full h-12 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-bold text-base disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
            >
              Kontrollo
            </Button>
          </motion.div>
        ) : (
          <motion.div
            key="feedback"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
              "rounded-2xl border-2 p-4 space-y-3",
              gradeResult.correct
                ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/70"
                : "border-rose-500 bg-rose-50 dark:bg-rose-950/70"
            )}
          >
            <div className="flex items-start gap-2.5">
              {gradeResult.correct ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
              ) : (
                <XCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
              )}
              <div className="space-y-1 text-sm">
                <p
                  className={cn(
                    "font-bold",
                    gradeResult.correct
                      ? "text-emerald-800 dark:text-emerald-300"
                      : "text-rose-800 dark:text-rose-300"
                  )}
                >
                  {gradeResult.correct
                    ? "E rikuperove! (+3 XP)"
                    : "Provo edhe një herë"}
                </p>
                <p className="text-xs sm:text-sm text-foreground/90">
                  {gradeResult.explanationSq}
                </p>
              </div>
            </div>

            <Button
              type="button"
              disabled={isSaving}
              onClick={() => void handleNext()}
              className={cn(
                "w-full h-11 font-bold",
                gradeResult.correct
                  ? "bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950"
                  : "bg-rose-600 text-white hover:bg-rose-500"
              )}
            >
              {isSaving ? (
                "Duke ruajtur..."
              ) : gradeResult.correct ? (
                <>
                  <Sparkles className="mr-1.5 h-4 w-4" />
                  Vazhdo
                </>
              ) : (
                "Provo sërish"
              )}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
