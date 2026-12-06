"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Eye,
  GraduationCap,
  Headphones,
  PenLine,
  Sparkles,
  Volume2,
  XCircle,
} from "lucide-react";
import type { IntlExamSet } from "@aleng/content";
import {
  submitIntlMiniExamAction,
  type SubmitIntlMiniExamResult,
} from "@/features/practice/actions";
import { speakEnglish, stopSpeaking } from "@/lib/speech/tts";
import {
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface IntlExamPrepProps {
  exams: IntlExamSet[];
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
}

type ExamFilter = "all" | "IELTS" | "TOEFL";

export function IntlExamPrep({
  exams,
  isAuthenticated,
  initialAccent,
}: IntlExamPrepProps) {
  const guest = useGuestState();
  const [accentOverride, setAccentOverride] = useState<AccentPref | null>(
    initialAccent ?? null
  );
  const accent: AccentPref = accentOverride ?? guest.accentPref;

  const [filter, setFilter] = useState<ExamFilter>("all");
  const [selectedId, setSelectedId] = useState(exams[0]?.id ?? "");
  const [readingAnswers, setReadingAnswers] = useState<Record<string, number>>(
    {}
  );
  const [listeningAnswers, setListeningAnswers] = useState<
    Record<string, number>
  >({});
  const [writingText, setWritingText] = useState("");
  const [showScript, setShowScript] = useState(false);
  const [result, setResult] = useState<SubmitIntlMiniExamResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const filtered = useMemo(
    () =>
      filter === "all" ? exams : exams.filter((e) => e.examType === filter),
    [exams, filter]
  );

  const current = filtered.find((e) => e.id === selectedId) ?? filtered[0];

  if (!current) return null;

  const wordCount = writingText.trim()
    ? writingText.trim().split(/\s+/).filter(Boolean).length
    : 0;

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) saveGuestPrefs({ accentPref: next });
  };

  const selectExam = (id: string) => {
    stopSpeaking();
    setSelectedId(id);
    setReadingAnswers({});
    setListeningAnswers({});
    setWritingText("");
    setShowScript(false);
    setResult(null);
  };

  const canSubmit =
    Object.keys(readingAnswers).length >= current.readingQuestions.length &&
    Object.keys(listeningAnswers).length >= current.listeningQuestions.length &&
    wordCount >= 10;

  const handleSubmit = async () => {
    if (!canSubmit || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await submitIntlMiniExamAction({
        examId: current.id,
        readingAnswers,
        listeningAnswers,
        writingText,
      });
      setResult(res);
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
          <GraduationCap className="size-3.5" />
          IELTS &amp; TOEFL Mini-Prep
        </div>
        <h1 className="text-2xl font-bold tracking-tight">
          Simulime të plota Reading, Listening &amp; Academic Writing
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Merr një vlerësim realist të Band-it IELTS (4.0–9.0) ose pikëve TOEFL
          iBT (/120) me shpjegime në shqip.
        </p>
      </div>

      {/* Type Filter + Exam Cards */}
      <div className="flex flex-wrap gap-1.5">
        {(["all", "IELTS", "TOEFL"] as const).map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => {
              setFilter(type);
              const first =
                type === "all" ? exams[0] : exams.find((e) => e.examType === type);
              if (first) selectExam(first.id);
            }}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors",
              filter === type
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card border-border text-muted-foreground hover:bg-muted"
            )}
          >
            {type === "all" ? `Të gjitha (${exams.length})` : type}
          </button>
        ))}
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((ex) => (
          <button
            key={ex.id}
            type="button"
            onClick={() => selectExam(ex.id)}
            className={cn(
              "text-left rounded-xl border p-3 transition-colors",
              ex.id === current.id
                ? "border-indigo-500/60 bg-indigo-50/70 dark:bg-indigo-950/30"
                : "border-border bg-card hover:bg-muted/50"
            )}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <Badge variant="outline" className="text-[10px]">
                {ex.examType}
              </Badge>
              <span className="text-[10px] text-muted-foreground">
                ~{ex.timeMinutes} min • +{ex.xp} XP
              </span>
            </div>
            <p className="text-xs sm:text-sm font-semibold">{ex.titleSq}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {ex.targetBandSq}
            </p>
          </button>
        ))}
      </div>

      {/* Exam Body */}
      <div className="space-y-4">
        {/* 1. READING SECTION */}
        <Card className="bg-card/90">
          <CardHeader className="pb-2">
            <CardTitle className="text-base sm:text-lg flex items-center gap-2">
              <BookOpen className="size-4 text-emerald-600" />
              1. Academic Reading — {current.readingPassageTitleEn}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl bg-muted/40 border border-border/70 p-4 text-sm sm:text-base leading-relaxed">
              {current.readingPassageEn}
            </div>

            {current.readingQuestions.map((q, idx) => {
              const chosen = readingAnswers[q.id];
              const rev = result?.readingReview.find((r) => r.id === q.id);
              return (
                <div
                  key={q.id}
                  className="rounded-xl border border-border p-3.5 space-y-2"
                >
                  <p className="text-xs sm:text-sm font-semibold">
                    R{idx + 1}. {q.promptEn}
                  </p>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {q.options.map((opt, oIdx) => (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={Boolean(result)}
                        onClick={() =>
                          setReadingAnswers((prev) => ({
                            ...prev,
                            [q.id]: oIdx,
                          }))
                        }
                        className={cn(
                          "text-left rounded-lg border px-3 py-2 text-xs transition-colors",
                          chosen === oIdx
                            ? "border-primary bg-primary/10 font-semibold"
                            : "border-border bg-card hover:bg-muted/60"
                        )}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {rev && (
                    <div
                      className={cn(
                        "rounded-lg px-3 py-2 text-xs flex items-start gap-2",
                        rev.correct
                          ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                          : "bg-rose-500/10 text-rose-800 dark:text-rose-300"
                      )}
                    >
                      {rev.correct ? (
                        <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="size-4 shrink-0 mt-0.5" />
                      )}
                      <span>{rev.explanationSq}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* 2. LISTENING SECTION */}
        <Card className="bg-card/90">
          <CardHeader className="pb-2">
            <CardTitle className="text-base sm:text-lg flex items-center gap-2">
              <Headphones className="size-4 text-sky-600" />
              2. Listening Section
            </CardTitle>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {current.listeningContextSq}
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={() =>
                  speakEnglish(current.listeningScriptEn, {
                    accent,
                    rate: 0.95,
                  })
                }
                className="gap-1.5"
              >
                <Volume2 className="size-4" />
                Dëgjo audion e provimit
              </Button>

              {result && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowScript((s) => !s)}
                  className="gap-1.5"
                >
                  <Eye className="size-3.5" />
                  {showScript ? "Fshih transkriptin" : "Shfaq transkriptin"}
                </Button>
              )}
            </div>

            {showScript && result && (
              <div className="rounded-xl bg-muted/50 border border-border p-3 text-xs sm:text-sm">
                {current.listeningScriptEn}
              </div>
            )}

            {current.listeningQuestions.map((q, idx) => {
              const chosen = listeningAnswers[q.id];
              const rev = result?.listeningReview.find((r) => r.id === q.id);
              return (
                <div
                  key={q.id}
                  className="rounded-xl border border-border p-3.5 space-y-2"
                >
                  <p className="text-xs sm:text-sm font-semibold">
                    L{idx + 1}. {q.promptEn}
                  </p>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {q.options.map((opt, oIdx) => (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={Boolean(result)}
                        onClick={() =>
                          setListeningAnswers((prev) => ({
                            ...prev,
                            [q.id]: oIdx,
                          }))
                        }
                        className={cn(
                          "text-left rounded-lg border px-3 py-2 text-xs transition-colors",
                          chosen === oIdx
                            ? "border-primary bg-primary/10 font-semibold"
                            : "border-border bg-card hover:bg-muted/60"
                        )}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {rev && (
                    <div
                      className={cn(
                        "rounded-lg px-3 py-2 text-xs flex items-start gap-2",
                        rev.correct
                          ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                          : "bg-rose-500/10 text-rose-800 dark:text-rose-300"
                      )}
                    >
                      {rev.correct ? (
                        <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="size-4 shrink-0 mt-0.5" />
                      )}
                      <span>{rev.explanationSq}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* 3. WRITING SECTION */}
        <Card className="bg-card/90">
          <CardHeader className="pb-2">
            <CardTitle className="text-base sm:text-lg flex items-center gap-2">
              <PenLine className="size-4 text-indigo-600" />
              3. Academic Writing Task
            </CardTitle>
            <p className="text-sm font-medium text-foreground pt-1">
              {current.writingPromptEn}
            </p>
            <p className="text-xs text-muted-foreground">
              Këshillë: {current.writingTipsSq}
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Fjalë kyçe:</span>
              {current.writingKeywords.map((kw) => {
                const used = writingText
                  .toLowerCase()
                  .includes(kw.toLowerCase());
                return (
                  <Badge
                    key={kw}
                    variant={used ? "default" : "outline"}
                    className="text-[11px]"
                  >
                    {kw}
                  </Badge>
                );
              })}
            </div>

            <textarea
              value={writingText}
              onChange={(e) => setWritingText(e.target.value)}
              disabled={Boolean(result)}
              rows={5}
              placeholder={`Shkruaj të paktën ${current.writingMinWords} fjalë në anglisht...`}
              className="w-full rounded-xl border border-input bg-background px-3.5 py-3 text-sm sm:text-base shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">
                Fjalë të shkruara: <strong>{wordCount}</strong> / min{" "}
                {current.writingMinWords}
              </span>

              {!result && (
                <Button
                  type="button"
                  disabled={!canSubmit || isSubmitting}
                  onClick={handleSubmit}
                  className="gap-1.5"
                >
                  <Sparkles className="size-4" />
                  {isSubmitting
                    ? "Duke vlerësuar provimin..."
                    : `Vlerëso ${current.examType} Mini-Prep (+${current.xp} XP)`}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* RESULT SUMMARY CARD */}
        {result && (
          <Card className="border-indigo-500/40 bg-gradient-to-br from-indigo-500/10 via-card to-card">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Sparkles className="size-5 text-indigo-500" />
                  Rezultati i Simulimit {current.examType}
                </CardTitle>
                <Badge variant="secondary">+{result.xpEarned} XP</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-3xl font-extrabold text-indigo-700 dark:text-indigo-300">
                  {result.scored.headlineScore}
                </span>
                <Badge>CEFR: {result.scored.cefrEquivalent}</Badge>
              </div>

              <p className="text-sm text-foreground/90">
                {result.scored.feedbackSq}
              </p>

              <div className="grid gap-2 sm:grid-cols-3 text-xs">
                <div className="rounded-xl border border-border bg-background/70 p-2.5">
                  <div className="text-muted-foreground">Reading</div>
                  <div className="font-bold text-sm">
                    {result.scored.readingLabel}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-background/70 p-2.5">
                  <div className="text-muted-foreground">Listening</div>
                  <div className="font-bold text-sm">
                    {result.scored.listeningLabel}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-background/70 p-2.5">
                  <div className="text-muted-foreground">Writing</div>
                  <div className="font-bold text-sm">
                    {result.scored.writingLabel} (Stili:{" "}
                    {result.style.clarityScore}/100)
                  </div>
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                {result.style.summarySq}
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
