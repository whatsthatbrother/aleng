"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Sparkles,
  Volume2,
  XCircle,
} from "lucide-react";
import type { PlacementTestData } from "@aleng/content";
import {
  scorePlacementTest,
  type PlacementAnswerItem,
  type PlacementResult,
} from "@aleng/core";
import {
  recordGuestPlacementResult,
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import { speakEnglish } from "@/lib/speech/tts";
import { submitPlacementTestAction } from "@/features/practice/actions";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface PlacementRunnerProps {
  test: PlacementTestData;
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
}

const skillLabelsSq = {
  vocab: "Fjalori",
  grammar: "Gramatika",
  reading: "Leximi",
  listening: "Dëgjimi",
} as const;

export function PlacementRunner({
  test,
  isAuthenticated,
  initialAccent,
}: PlacementRunnerProps) {
  const guest = useGuestState();
  const [accentOverride, setAccentOverride] = useState<AccentPref | null>(
    initialAccent ?? null
  );
  const accent: AccentPref = accentOverride ?? guest.accentPref;

  const [qIndex, setQIndex] = useState(0);
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);
  const [isChecked, setIsChecked] = useState(false);
  const [answers, setAnswers] = useState<PlacementAnswerItem[]>([]);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [result, setResult] = useState<{
    diagnosis: PlacementResult;
    xpEarned: number;
    savedToCloud: boolean;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const currentQ = test.questions[qIndex];
  const progressValue = result
    ? 100
    : Math.round(((qIndex + (isChecked ? 1 : 0)) / test.questions.length) * 100);

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) {
      saveGuestPrefs({ accentPref: next });
    }
  };

  const handleCheck = () => {
    if (!currentQ || pickedIndex === null || isChecked) return;
    setIsChecked(true);
  };

  const handleNext = async () => {
    if (!currentQ || pickedIndex === null || !isChecked || isSaving) return;

    const nextAnswers: PlacementAnswerItem[] = [
      ...answers,
      {
        cefr: currentQ.cefr,
        skill: currentQ.skill,
        correct: pickedIndex === currentQ.correctIndex,
      },
    ];
    const nextSelectedIndices = [...selectedIndices, pickedIndex];
    setAnswers(nextAnswers);
    setSelectedIndices(nextSelectedIndices);

    if (qIndex < test.questions.length - 1) {
      setQIndex((i) => i + 1);
      setPickedIndex(null);
      setIsChecked(false);
      return;
    }

    setIsSaving(true);
    try {
      if (isAuthenticated) {
        const res = await submitPlacementTestAction({
          testId: test.id,
          selectedIndices: nextSelectedIndices,
        });
        setResult({
          diagnosis: res.diagnosis,
          xpEarned: res.xpEarned,
          savedToCloud: res.savedToCloud,
        });
      } else {
        const diagnosis = scorePlacementTest(nextAnswers);
        const res = recordGuestPlacementResult({
          estimatedCefr: diagnosis.estimatedCefr,
          overallScore: diagnosis.overallScore,
          xp: test.xp,
        });
        setResult({
          diagnosis,
          xpEarned: res.xpEarned,
          savedToCloud: false,
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/practice"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Praktika
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleAccent}
            className="rounded-lg border border-border/80 bg-card px-2.5 py-1 text-xs font-bold"
          >
            {accent === "US" ? "EN · US" : "EN · UK"}
          </button>
          {!result && (
            <span className="font-mono text-xs font-bold text-muted-foreground">
              {qIndex + 1}/{test.questions.length}
            </span>
          )}
        </div>
      </div>

      <Progress value={progressValue} className="h-2.5" />

      {!result && currentQ ? (
        <Card className="border-border/70">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <Badge variant="secondary" className="text-xs font-bold">
                {currentQ.cefr} • {skillLabelsSq[currentQ.skill]}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {test.titleSq}
              </span>
            </div>
            <CardTitle className="text-lg mt-2">{currentQ.promptSq}</CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            {currentQ.contextEn && (
              <div className="rounded-xl border border-border/70 bg-muted/40 p-3.5 text-sm leading-relaxed font-medium">
                {currentQ.contextEn}
              </div>
            )}

            {currentQ.audioTextEn && (
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  speakEnglish(currentQ.audioTextEn!, { accent, rate: 0.9 })
                }
                className="w-full justify-center"
              >
                <Volume2 className="mr-2 h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Dëgjo fjalinë në anglisht
              </Button>
            )}

            <div className="grid gap-2">
              {currentQ.options.map((opt, idx) => {
                const selected = pickedIndex === idx;
                const showRight = isChecked && idx === currentQ.correctIndex;
                const showWrong =
                  isChecked && selected && idx !== currentQ.correctIndex;

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isChecked}
                    onClick={() => setPickedIndex(idx)}
                    className={cn(
                      "w-full rounded-xl border px-3.5 py-3 text-left text-sm font-medium transition-colors",
                      !isChecked &&
                        selected &&
                        "border-emerald-500 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200",
                      !isChecked &&
                        !selected &&
                        "border-border/70 hover:bg-muted/50",
                      showRight &&
                        "border-emerald-500 bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 font-semibold",
                      showWrong &&
                        "border-rose-500 bg-rose-500/15 text-rose-900 dark:text-rose-200"
                    )}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {isChecked && (
              <div
                className={cn(
                  "rounded-xl border p-3 text-xs space-y-1",
                  pickedIndex === currentQ.correctIndex
                    ? "border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200"
                    : "border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200"
                )}
              >
                <p className="font-bold flex items-center gap-1.5">
                  {pickedIndex === currentQ.correctIndex ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Saktë!
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4" />
                      Jo saktë
                    </>
                  )}
                </p>
                <p>{currentQ.explanationSq}</p>
              </div>
            )}

            {!isChecked ? (
              <Button
                type="button"
                size="lg"
                disabled={pickedIndex === null}
                onClick={handleCheck}
                className="w-full h-11 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 font-bold"
              >
                Kontrollo
              </Button>
            ) : (
              <Button
                type="button"
                size="lg"
                disabled={isSaving}
                onClick={handleNext}
                className="w-full h-11 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 font-bold"
              >
                {isSaving
                  ? "Duke llogaritur..."
                  : qIndex < test.questions.length - 1
                    ? "Pyetja tjetër"
                    : "Shiko rezultatin"}
              </Button>
            )}
          </CardContent>
        </Card>
      ) : result ? (
        <Card className="border-emerald-500/50 bg-gradient-to-br from-emerald-50/70 via-card to-card dark:from-emerald-950/30">
          <CardHeader className="text-center pb-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
              <Award className="h-8 w-8" />
            </div>
            <CardTitle className="text-2xl font-extrabold mt-2">
              Niveli yt: {result.diagnosis.estimatedCefr}
            </CardTitle>
            <CardDescription className="text-sm text-foreground/85">
              {result.diagnosis.recommendationSq}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="flex items-center justify-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <Sparkles className="h-4 w-4" />
              +{result.xpEarned} XP • Saktësia totale:{" "}
              {Math.round(result.diagnosis.overallScore * 100)}%
            </div>

            <div className="space-y-2.5 rounded-xl border border-border/70 bg-background/70 p-3.5">
              {(["vocab", "grammar", "reading", "listening"] as const).map(
                (sk) => {
                  const pct = Math.round(
                    result.diagnosis.perSkillScores[sk] * 100
                  );
                  return (
                    <div key={sk} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span>{skillLabelsSq[sk]}</span>
                        <span>{pct}%</span>
                      </div>
                      <Progress value={pct} className="h-2" />
                    </div>
                  );
                }
              )}
            </div>

            <div className="grid gap-2">
              <Link
                href={`/learn?level=${result.diagnosis.estimatedCefr}`}
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "w-full h-11 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 font-semibold"
                )}
              >
                Vazhdo te Rruga e Mësimit
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
              <Link
                href="/profile"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "w-full h-11 font-semibold"
                )}
              >
                Shiko Profilin
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
