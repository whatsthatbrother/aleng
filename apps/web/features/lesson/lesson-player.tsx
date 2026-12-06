"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, RotateCcw, X, XCircle } from "lucide-react";
import type { CefrLevel, Exercise, LessonData } from "@aleng/content";
import {
  DEFAULT_UNIT_UNLOCK_SCORE,
  gradeExercise,
  type GradeResult,
} from "@aleng/core";
import {
  recordGuestLessonCompletion,
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import { completeLessonAction } from "./actions";
import { getErrorTagLabel } from "./error-tag-labels";
import { IntroDeck } from "./intro-deck";
import { LessonSummary } from "./lesson-summary";
import { MultipleChoiceExercise } from "./exercises/multiple-choice";
import { TokenBuilderExercise } from "./exercises/token-builder";
import { FillBlankExercise } from "./exercises/fill-blank";
import { TranslateExercise } from "./exercises/translate";
import { MatchPairsExercise } from "./exercises/match-pairs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface LessonPlayerProps {
  lesson: LessonData;
  levelCode?: CefrLevel;
  nextLessonId?: string;
  nextUnitTitleSq?: string;
  minCheckpointScore?: number;
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
}

type Stage = "intro" | "exercises" | "summary";

interface RecordedMistake {
  exerciseId: string;
  errorTag: string;
  userAnswer: unknown;
}

interface QueueEntry {
  exercise: Exercise;
  attempt: number;
  isRetry: boolean;
}

function hasAnswer(exercise: Exercise, answer: unknown): boolean {
  switch (exercise.kind) {
    case "multiple_choice":
    case "listen_select":
      return typeof answer === "number";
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

function formatExpectedAnswer(exercise: Exercise, expected: unknown): string {
  if (
    (exercise.kind === "multiple_choice" ||
      exercise.kind === "listen_select") &&
    typeof expected === "number"
  ) {
    return exercise.options[expected] ?? "";
  }
  if (exercise.kind === "match_pairs") {
    return exercise.pairs.map((p) => `${p.en} = ${p.sq}`).join(" • ");
  }
  return String(expected ?? "");
}

export function LessonPlayer({
  lesson,
  levelCode = "A1",
  nextLessonId,
  nextUnitTitleSq,
  minCheckpointScore = DEFAULT_UNIT_UNLOCK_SCORE,
  isAuthenticated,
  initialAccent,
}: LessonPlayerProps) {
  const guestState = useGuestState();
  const [accentOverride, setAccentOverride] = useState<AccentPref | null>(
    initialAccent ?? null
  );
  const accent: AccentPref = accentOverride ?? guestState.accentPref;

  const hasIntro =
    Boolean(lesson.learn?.length) ||
    Boolean(lesson.vocabItems?.length) ||
    Boolean(lesson.phrases?.length) ||
    Boolean(lesson.grammarTopic);

  const [stage, setStage] = useState<Stage>(hasIntro ? "intro" : "exercises");
  const [queue, setQueue] = useState<QueueEntry[]>(() =>
    lesson.exercises.map((exercise) => ({
      exercise,
      attempt: 1,
      isRetry: false,
    }))
  );
  const [exIndex, setExIndex] = useState(0);
  const [userAnswer, setUserAnswer] = useState<unknown>(null);
  const [gradeResult, setGradeResult] = useState<GradeResult | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [mistakes, setMistakes] = useState<RecordedMistake[]>([]);
  const [answersById, setAnswersById] = useState<Record<string, unknown>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [summaryData, setSummaryData] = useState<{
    accuracyPercent: number;
    xpEarned: number;
    perfectBonus: number;
    streakCurrent: number;
    savedToCloud: boolean;
    checkpointPassed: boolean;
  } | null>(null);

  const currentEntry = queue[exIndex]!;
  const currentExercise = currentEntry.exercise;

  const progressValue =
    stage === "intro"
      ? 5
      : stage === "summary"
        ? 100
        : Math.round(
            ((exIndex + (gradeResult ? 1 : 0)) / Math.max(1, queue.length)) *
              100
          );

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) {
      saveGuestPrefs({ accentPref: next });
    }
  };

  const handleCheck = () => {
    if (!hasAnswer(currentExercise, userAnswer) || gradeResult) return;
    const result = gradeExercise(currentExercise, userAnswer);
    setGradeResult(result);

    if (!currentEntry.isRetry) {
      setAnswersById((prev) => ({
        ...prev,
        [currentExercise.id]: userAnswer,
      }));
      if (result.correct) {
        setCorrectCount((c) => c + 1);
      } else {
        const tags =
          currentExercise.errorTags.length > 0
            ? currentExercise.errorTags
            : ["GENERAL"];
        setMistakes((prev) => [
          ...prev,
          ...tags.map((tag) => ({
            exerciseId: currentExercise.id,
            errorTag: tag,
            userAnswer,
          })),
        ]);
      }
    }

    if (!result.correct && currentEntry.attempt < 3) {
      setQueue((prev) => [
        ...prev,
        {
          exercise: currentExercise,
          attempt: currentEntry.attempt + 1,
          isRetry: true,
        },
      ]);
    }
  };

  const handleContinue = async () => {
    if (!gradeResult) return;

    if (exIndex < queue.length - 1) {
      setExIndex((i) => i + 1);
      setUserAnswer(null);
      setGradeResult(null);
      return;
    }

    const total = lesson.exercises.length;
    const score = total > 0 ? correctCount / total : 1;
    const accuracyPercent = Math.round(score * 100);

    const srsItems = [
      ...(lesson.vocabItems ?? []).map((v) => ({
        itemType: "vocab" as const,
        itemId: v.id,
      })),
      ...(lesson.phrases ?? []).map((p) => ({
        itemType: "phrase" as const,
        itemId: p.id,
      })),
    ];

    setIsSaving(true);
    try {
      if (isAuthenticated) {
        const res = await completeLessonAction({
          lessonId: lesson.id,
          answers: answersById,
        });
        setSummaryData({
          accuracyPercent: res.accuracyPercent,
          xpEarned: res.xpEarned,
          perfectBonus: res.perfectBonus,
          streakCurrent: res.streakCurrent,
          savedToCloud: res.savedToCloud,
          checkpointPassed: res.checkpointPassed,
        });
      } else {
        const res = recordGuestLessonCompletion({
          lessonId: lesson.id,
          score,
          baseXp: lesson.xp,
          mistakes: mistakes.map((m) => ({
            exerciseId: m.exerciseId,
            errorTag: m.errorTag,
          })),
          srsItems,
        });
        const isCheckpoint = lesson.type === "checkpoint";
        setSummaryData({
          accuracyPercent,
          xpEarned: res.xpEarned,
          perfectBonus: res.perfectBonus,
          streakCurrent: res.streakCurrent,
          savedToCloud: false,
          checkpointPassed: isCheckpoint ? score >= minCheckpointScore : false,
        });
      }
      setStage("summary");
    } finally {
      setIsSaving(false);
    }
  };

  const handleRetry = () => {
    setStage(hasIntro ? "intro" : "exercises");
    setQueue(
      lesson.exercises.map((exercise) => ({
        exercise,
        attempt: 1,
        isRetry: false,
      }))
    );
    setExIndex(0);
    setUserAnswer(null);
    setGradeResult(null);
    setCorrectCount(0);
    setMistakes([]);
    setAnswersById({});
    setSummaryData(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Top Progress Bar */}
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-3 px-4">
          <Link
            href={`/learn?level=${levelCode}`}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Dil nga mësimi"
          >
            <X className="h-5 w-5" />
          </Link>

          <Progress value={progressValue} className="flex-1 h-2.5" />

          <button
            type="button"
            onClick={toggleAccent}
            className="shrink-0 rounded-lg border border-border/80 bg-card px-2.5 py-1 text-xs font-bold hover:border-emerald-500/50"
            title="Ndërro theksin (US / UK)"
          >
            {accent === "US" ? "EN · US" : "EN · UK"}
          </button>

          {stage === "exercises" && (
            <span className="shrink-0 font-mono text-xs font-semibold text-muted-foreground">
              {exIndex + 1}/{queue.length}
            </span>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col mx-auto w-full max-w-2xl px-4 py-6 pb-44">
        {stage === "intro" && (
          <IntroDeck
            lesson={lesson}
            accent={accent}
            onStartExercises={() => setStage("exercises")}
          />
        )}

        {stage === "exercises" && (
          <div className="flex-1 flex flex-col justify-center py-2 space-y-3">
            {currentEntry.isRetry && (
              <div>
                <Badge
                  variant="outline"
                  className="border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-bold gap-1"
                >
                  <RotateCcw className="h-3 w-3" />
                  Përsëritje e gabimit (prova {currentEntry.attempt}/3)
                </Badge>
              </div>
            )}

            {currentExercise.kind === "multiple_choice" ||
            currentExercise.kind === "listen_select" ? (
              <MultipleChoiceExercise
                key={`${currentExercise.id}-${currentEntry.attempt}`}
                exercise={currentExercise}
                accent={accent}
                selectedIndex={
                  typeof userAnswer === "number" ? userAnswer : null
                }
                disabled={Boolean(gradeResult)}
                isChecked={Boolean(gradeResult)}
                onSelect={(idx) => setUserAnswer(idx)}
              />
            ) : currentExercise.kind === "word_bank" ||
              currentExercise.kind === "reorder_sentence" ? (
              <TokenBuilderExercise
                key={`${currentExercise.id}-${currentEntry.attempt}`}
                exercise={currentExercise}
                disabled={Boolean(gradeResult)}
                onChange={(tokens) => setUserAnswer(tokens)}
              />
            ) : currentExercise.kind === "fill_blank" ? (
              <FillBlankExercise
                key={`${currentExercise.id}-${currentEntry.attempt}`}
                exercise={currentExercise}
                value={typeof userAnswer === "string" ? userAnswer : ""}
                disabled={Boolean(gradeResult)}
                onChange={(val) => setUserAnswer(val)}
                onSubmit={handleCheck}
              />
            ) : currentExercise.kind === "translate_sq_en" ||
              currentExercise.kind === "translate_en_sq" ? (
              <TranslateExercise
                key={`${currentExercise.id}-${currentEntry.attempt}`}
                exercise={currentExercise}
                accent={accent}
                value={typeof userAnswer === "string" ? userAnswer : ""}
                disabled={Boolean(gradeResult)}
                onChange={(val) => setUserAnswer(val)}
                onSubmit={handleCheck}
              />
            ) : (
              <MatchPairsExercise
                key={`${currentExercise.id}-${currentEntry.attempt}`}
                exercise={currentExercise}
                disabled={Boolean(gradeResult)}
                onChange={(mapping) => setUserAnswer(mapping)}
              />
            )}
          </div>
        )}

        {stage === "summary" && summaryData && (
          <LessonSummary
            lessonTitle={lesson.titleSq}
            levelCode={levelCode}
            accuracyPercent={summaryData.accuracyPercent}
            xpEarned={summaryData.xpEarned}
            perfectBonus={summaryData.perfectBonus}
            streakCurrent={summaryData.streakCurrent}
            savedToCloud={summaryData.savedToCloud}
            isCheckpoint={lesson.type === "checkpoint"}
            checkpointPassed={summaryData.checkpointPassed}
            nextLessonId={nextLessonId}
            nextUnitTitleSq={nextUnitTitleSq}
            onRetry={handleRetry}
          />
        )}
      </main>

      {/* Bottom Check / Feedback Bar */}
      {stage === "exercises" && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-background/95 backdrop-blur-md">
          <AnimatePresence mode="wait">
            {!gradeResult ? (
              <motion.div
                key="check-bar"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mx-auto max-w-2xl p-4"
              >
                <Button
                  type="button"
                  disabled={!hasAnswer(currentExercise, userAnswer)}
                  onClick={handleCheck}
                  className="w-full h-12 rounded-xl bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-bold text-base disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
                >
                  Kontrollo
                </Button>
              </motion.div>
            ) : (
              <motion.div
                key="feedback-bar"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={cn(
                  "border-t-2",
                  gradeResult.correct
                    ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/90"
                    : "border-rose-500 bg-rose-50 dark:bg-rose-950/90"
                )}
              >
                <div className="mx-auto max-w-2xl p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    {gradeResult.correct ? (
                      <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                    ) : (
                      <XCircle className="h-6 w-6 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                    )}
                    <div className="space-y-1 flex-1 min-w-0">
                      <p
                        className={cn(
                          "font-extrabold text-base",
                          gradeResult.correct
                            ? gradeResult.almostCorrect
                              ? "text-amber-700 dark:text-amber-300"
                              : "text-emerald-800 dark:text-emerald-300"
                            : "text-rose-800 dark:text-rose-300"
                        )}
                      >
                        {gradeResult.correct
                          ? gradeResult.almostCorrect
                            ? "Pothuajse e saktë!"
                            : "Shkëlqyeshëm!"
                          : "Jo saktë"}
                      </p>

                      {gradeResult.correct &&
                        gradeResult.almostCorrect &&
                        gradeResult.typoNoticeSq && (
                          <p className="text-xs sm:text-sm font-medium text-amber-800 dark:text-amber-200">
                            {gradeResult.typoNoticeSq}
                          </p>
                        )}

                      {!gradeResult.correct && (
                        <p className="text-xs sm:text-sm text-rose-900 dark:text-rose-100 font-medium">
                          Përgjigjja e saktë:{" "}
                          <span className="font-bold underline">
                            {formatExpectedAnswer(
                              currentExercise,
                              gradeResult.expected
                            )}
                          </span>
                        </p>
                      )}

                      {!gradeResult.correct && currentEntry.attempt < 3 && (
                        <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                          Ky ushtrim do të rikthehet në fund të mësimit për ta përforcuar.
                        </p>
                      )}

                      <p className="text-xs sm:text-sm text-foreground/90 leading-snug">
                        {gradeResult.explanationSq}
                      </p>

                      {!gradeResult.correct &&
                        gradeResult.errorTags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {gradeResult.errorTags.map((tag) => (
                              <Badge
                                key={tag}
                                variant="outline"
                                className="border-rose-500/40 bg-rose-500/15 text-rose-800 dark:text-rose-200 text-[10px]"
                              >
                                {getErrorTagLabel(tag)}
                              </Badge>
                            ))}
                          </div>
                        )}
                    </div>
                  </div>

                  <Button
                    type="button"
                    disabled={isSaving}
                    onClick={handleContinue}
                    className={cn(
                      "w-full h-12 rounded-xl font-bold text-base",
                      gradeResult.correct
                        ? "bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
                        : "bg-rose-600 text-white hover:bg-rose-500 dark:bg-rose-500"
                    )}
                  >
                    {isSaving
                      ? "Duke ruajtur..."
                      : exIndex < queue.length - 1
                        ? "Vazhdo"
                        : "Përfundo mësimin"}
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
