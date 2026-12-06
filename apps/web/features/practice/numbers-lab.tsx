"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Hash,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from "lucide-react";
import type { NumberListeningItem } from "@aleng/content";
import { gradeNumberAnswer } from "@aleng/core";
import {
  submitNumbersSessionAction,
  type SubmitNumbersSessionResult,
} from "@/features/practice/actions";
import {
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import { speakEnglish, stopSpeaking } from "@/lib/speech/tts";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface NumbersLabProps {
  items: NumberListeningItem[];
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
}

type CategoryFilter = "all" | "time" | "date" | "price" | "phone" | "quantity";

const CATEGORY_LABELS: Array<{ id: CategoryFilter; label: string }> = [
  { id: "all", label: "Të gjitha" },
  { id: "time", label: "Orë" },
  { id: "date", label: "Data" },
  { id: "price", label: "Çmime" },
  { id: "phone", label: "Telefona" },
  { id: "quantity", label: "Sasi" },
];

const ROUND_SIZE = 8;

function pickRoundItems(
  all: NumberListeningItem[],
  cat: CategoryFilter,
  offset: number
): NumberListeningItem[] {
  const pool = cat === "all" ? all : all.filter((x) => x.category === cat);
  if (pool.length <= ROUND_SIZE) return pool;
  const out: NumberListeningItem[] = [];
  for (let i = 0; i < ROUND_SIZE; i++) {
    const idx = (offset * ROUND_SIZE + i) % pool.length;
    out.push(pool[idx]!);
  }
  return out;
}

export function NumbersLab({
  items,
  isAuthenticated,
  initialAccent,
}: NumbersLabProps) {
  const guest = useGuestState();
  const [accentOverride, setAccentOverride] = useState<AccentPref | null>(
    initialAccent ?? null
  );
  const accent: AccentPref = accentOverride ?? guest.accentPref;

  const [category, setCategory] = useState<CategoryFilter>("all");
  const [roundOffset, setRoundOffset] = useState(0);
  const [idx, setIdx] = useState(0);
  const [rate, setRate] = useState<0.85 | 1>(1);
  const [inputValue, setInputValue] = useState("");
  const [answersMap, setAnswersMap] = useState<Record<string, string>>({});
  const [checkedCorrect, setCheckedCorrect] = useState<boolean | null>(null);
  const [summary, setSummary] = useState<SubmitNumbersSessionResult | null>(
    null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const roundItems = pickRoundItems(items, category, roundOffset);
  const current = roundItems[idx];

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) {
      saveGuestPrefs({ accentPref: next });
    }
  };

  const resetRound = (nextCat: CategoryFilter, nextOffset: number) => {
    stopSpeaking();
    setCategory(nextCat);
    setRoundOffset(nextOffset);
    setIdx(0);
    setInputValue("");
    setAnswersMap({});
    setCheckedCorrect(null);
    setSummary(null);
  };

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!current || checkedCorrect !== null || !inputValue.trim()) return;
    const res = gradeNumberAnswer(current.acceptedAnswers, inputValue);
    setAnswersMap((prev) => ({ ...prev, [current.id]: inputValue.trim() }));
    setCheckedCorrect(res.correct);
  };

  const handleNextOrFinish = async () => {
    if (!current) return;
    if (idx + 1 < roundItems.length) {
      stopSpeaking();
      setIdx((i) => i + 1);
      setInputValue("");
      setCheckedCorrect(null);
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = roundItems.map((it) => ({
        id: it.id,
        answer: answersMap[it.id] ?? "",
      }));
      const res = await submitNumbersSessionAction({ answers: payload });
      setSummary(res);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/practice"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "gap-1.5 -ml-2"
          )}
        >
          <ArrowLeft className="size-4" />
          Praktiko Aftësitë
        </Link>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={toggleAccent}
          className="gap-1.5"
        >
          <Volume2 className="size-4" />
          Theksi: {accent}
        </Button>
      </div>

      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-full mb-2">
          <Hash className="size-3.5" />
          Dëgjim Numrash (Numblr-style)
        </div>
        <h1 className="text-2xl font-bold tracking-tight">
          Kupto orët, datat, çmimet dhe telefonat me shpejtësi native
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Dëgjo fjalinë e plotë (teksti fshihet derisa të përgjigjesh) dhe
          shkruaj shifrën ose datën e saktë.
        </p>
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORY_LABELS.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => resetRound(cat.id, 0)}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-medium border transition-colors",
              category === cat.id
                ? "bg-indigo-500/15 border-indigo-500/40 text-indigo-700 dark:text-indigo-300 font-semibold"
                : "bg-card border-border text-muted-foreground hover:bg-muted"
            )}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {summary ? (
        <Card className="border-emerald-500/35 bg-card/90">
          <CardHeader>
            <CardTitle className="flex items-center justify-between gap-2 text-lg">
              <span className="flex items-center gap-2">
                <Sparkles className="size-5 text-emerald-500" />
                Rundi përfundoi!
              </span>
              <Badge variant="secondary">+{summary.xpEarned} XP</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm font-semibold">
              Rezultati: {summary.correctCount} / {summary.totalCount} të sakta (
              {summary.scorePercent ?? 0}%)
            </p>

            <div className="space-y-2">
              {summary.results.map((r, i) => (
                <div
                  key={r.id}
                  className={cn(
                    "rounded-xl border p-3 text-xs sm:text-sm space-y-1",
                    r.correct
                      ? "border-emerald-500/35 bg-emerald-500/5"
                      : "border-rose-500/35 bg-rose-500/5"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">
                      #{i + 1} • Përgjigjja e saktë: {r.displayAnswer}
                    </span>
                    {r.correct ? (
                      <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="size-4 text-rose-600 shrink-0" />
                    )}
                  </div>
                  <p className="text-foreground/90">&ldquo;{r.spokenEn}&rdquo;</p>
                  <p className="text-muted-foreground">{r.translationSq}</p>
                </div>
              ))}
            </div>

            <Button
              type="button"
              onClick={() => resetRound(category, roundOffset + 1)}
              className="gap-1.5"
            >
              <RotateCcw className="size-4" />
              Fillo rund të ri (8 pyetje)
            </Button>
          </CardContent>
        </Card>
      ) : current ? (
        <Card className="border-indigo-500/30 bg-card/90">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant="outline">{current.cefr}</Badge>
                <Badge variant="secondary">{current.contextSq}</Badge>
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                Pyetja {idx + 1} / {roundItems.length}
              </span>
            </div>
            <CardTitle className="text-base sm:text-lg pt-1">
              {current.promptSq}
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={() =>
                  speakEnglish(current.spokenEn, { accent, rate })
                }
                className="gap-2"
              >
                <Volume2 className="size-4" />
                Dëgjo audion
              </Button>

              <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
                {([0.85, 1] as const).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setRate(spd)}
                    className={cn(
                      "px-2.5 py-1 rounded-md text-xs font-semibold transition-colors",
                      rate === spd
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleCheck} className="flex flex-col sm:flex-row gap-2">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                disabled={checkedCorrect !== null}
                placeholder="Shkruaj shifrën, orën, datën ose çmimin..."
                className="flex-1 text-base"
              />
              {checkedCorrect === null ? (
                <Button type="submit" disabled={!inputValue.trim()}>
                  Kontrollo
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={handleNextOrFinish}
                  disabled={isSubmitting}
                  className="gap-1.5"
                >
                  {idx + 1 < roundItems.length
                    ? "Pyetja tjetër"
                    : isSubmitting
                      ? "Duke ruajtur..."
                      : "Shih rezultatin"}
                  <ArrowRight className="size-4" />
                </Button>
              )}
            </form>

            {checkedCorrect !== null && (
              <div
                className={cn(
                  "rounded-xl border p-3.5 text-xs sm:text-sm space-y-1.5",
                  checkedCorrect
                    ? "border-emerald-500/40 bg-emerald-500/10"
                    : "border-rose-500/40 bg-rose-500/10"
                )}
              >
                <div className="flex items-center gap-2 font-bold">
                  {checkedCorrect ? (
                    <>
                      <CheckCircle2 className="size-4 text-emerald-600" />
                      <span className="text-emerald-700 dark:text-emerald-300">
                        Saktë! ({current.displayAnswer})
                      </span>
                    </>
                  ) : (
                    <>
                      <XCircle className="size-4 text-rose-600" />
                      <span className="text-rose-700 dark:text-rose-300">
                        Përgjigjja e saktë: {current.displayAnswer}
                      </span>
                    </>
                  )}
                </div>
                <p className="font-medium text-foreground">
                  &ldquo;{current.spokenEn}&rdquo;
                </p>
                <p className="text-muted-foreground">{current.translationSq}</p>
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
