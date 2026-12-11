"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Languages,
  Sparkles,
  Square,
  Volume2,
  XCircle,
} from "lucide-react";
import type { GradedArticle } from "@aleng/content";
import {
  saveGlossaryWordToSrsAction,
  submitGradedArticleAction,
  type SubmitGradedArticleResult,
} from "@/features/practice/actions";
import {
  addGuestSrsItem,
  makeSrsCardKey,
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import {
  speakEnglish,
  speakEnglishAsync,
  stopSpeaking,
} from "@/lib/speech/tts";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface GradedReaderProps {
  articles: GradedArticle[];
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
  serverSavedPhraseIds: string[];
}

type LevelKey = "L1" | "L2" | "L3";

const LEVEL_TABS: Array<{ id: LevelKey; label: string; sub: string }> = [
  { id: "L1", label: "Niveli 1", sub: "A1–A2" },
  { id: "L2", label: "Niveli 2", sub: "B1–B2" },
  { id: "L3", label: "Niveli 3", sub: "C1–C2" },
];

export function GradedReader({
  articles,
  isAuthenticated,
  initialAccent,
  serverSavedPhraseIds,
}: GradedReaderProps) {
  const guest = useGuestState();
  const [accentOverride, setAccentOverride] = useState<AccentPref | null>(
    initialAccent ?? null
  );
  const accent: AccentPref = accentOverride ?? guest.accentPref;

  const [selectedId, setSelectedId] = useState(articles[0]?.id ?? "");
  const [levelKey, setLevelKey] = useState<LevelKey>("L1");
  const [rate, setRate] = useState<0.8 | 1>(1);
  const [isPlayingAll, setIsPlayingAll] = useState(false);
  const [showTranslations, setShowTranslations] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] =
    useState<SubmitGradedArticleResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [savedPhraseIds, setSavedPhraseIds] =
    useState<string[]>(serverSavedPhraseIds);
  const [isSavingSrs, startSrsTransition] = useTransition();

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const current =
    articles.find((a) => a.id === selectedId) ?? articles[0];

  if (!current) return null;

  const activeBlock = current.levels[levelKey];

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) saveGuestPrefs({ accentPref: next });
  };

  const selectArticle = (id: string) => {
    stopSpeaking();
    setIsPlayingAll(false);
    setSelectedId(id);
    setAnswers({});
    setQuizResult(null);
  };

  const handleTogglePlayAll = async () => {
    if (isPlayingAll) {
      stopSpeaking();
      setIsPlayingAll(false);
      return;
    }
    setIsPlayingAll(true);
    try {
      const fullText = activeBlock.paragraphs.map((p) => p.textEn).join(" ");
      await speakEnglishAsync(fullText, { accent, rate });
    } finally {
      setIsPlayingAll(false);
    }
  };

  const isPhraseSaved = (id: string) =>
    isAuthenticated
      ? savedPhraseIds.includes(id)
      : Boolean(guest.srsCards[makeSrsCardKey("phrase", id)]);

  const handleSaveParagraph = (phraseId: string) => {
    if (!isAuthenticated) {
      addGuestSrsItem("phrase", phraseId);
      return;
    }
    startSrsTransition(async () => {
      const res = await saveGlossaryWordToSrsAction({
        itemId: phraseId,
        itemType: "phrase",
      });
      if (res.saved) {
        setSavedPhraseIds((prev) =>
          prev.includes(phraseId) ? prev : [...prev, phraseId]
        );
      }
    });
  };

  const handleSubmitQuiz = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await submitGradedArticleAction({
        articleId: current.id,
        level: levelKey,
        answers,
      });
      setQuizResult(res);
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
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full mb-2">
          <BookOpen className="size-3.5" />
          Artikuj të Graduar (3 Nivele · News in Levels style)
        </div>
        <h1 className="text-2xl font-bold tracking-tight">
          Lexo të njëjtin artikull nga A1 në C2
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Nise nga Niveli 1 për kuptimin bazë, pastaj rrite vështirësinë te
          Niveli 2 dhe 3 për fjalor më të pasur.
        </p>
      </div>

      {/* Article Selector Strip */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((art) => (
          <button
            key={art.id}
            type="button"
            onClick={() => selectArticle(art.id)}
            className={cn(
              "text-left rounded-xl border p-3 transition-colors",
              art.id === current.id
                ? "border-emerald-500/60 bg-emerald-50/70 dark:bg-emerald-950/30"
                : "border-border bg-card hover:bg-muted/50"
            )}
          >
            <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
              {art.topicSq}
            </span>
            <p className="text-xs sm:text-sm font-semibold mt-0.5 line-clamp-2">
              {art.titleSq}
            </p>
          </button>
        ))}
      </div>

      {/* Main Article Card */}
      <Card className="border-emerald-500/30 bg-card/90">
        <CardHeader className="pb-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Badge variant="outline" className="mb-1.5">
                {current.topicSq}
              </Badge>
              <CardTitle className="text-lg sm:text-xl">
                {current.titleEn}
              </CardTitle>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {current.titleSq}
              </p>
            </div>
            <Badge variant="secondary">+{current.xp} XP</Badge>
          </div>

          {/* 3-Level Switcher */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap sm:inline-flex w-full sm:w-auto rounded-xl border border-border bg-muted/40 p-1 gap-1">
              {LEVEL_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setIsPlayingAll(false);
                    setLevelKey(t.id);
                  }}
                  className={cn(
                    "flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors text-center",
                    levelKey === t.id
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t.label} ({t.sub})
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={handleTogglePlayAll}
                className="gap-1.5 h-8 text-xs"
              >
                {isPlayingAll ? (
                  <>
                    <Square className="size-3.5 fill-current" />
                    Ndalo
                  </>
                ) : (
                  <>
                    <Volume2 className="size-3.5" />
                    Dëgjo ({rate}x)
                  </>
                )}
              </Button>

              <button
                type="button"
                onClick={() => setRate((r) => (r === 1 ? 0.8 : 1))}
                className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold hover:bg-muted"
              >
                {rate}x
              </button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowTranslations((s) => !s)}
                className="gap-1.5 h-8 text-xs"
              >
                <Languages className="size-3.5" />
                {showTranslations ? "Fshih shqip" : "Përkthimi shqip"}
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Paragraphs + Sentence Mining */}
          <div className="space-y-3">
            {activeBlock.paragraphs.map((p, idx) => {
              const smId = `sm-ga-${current.id}-${levelKey}-${idx}`;
              const saved = isPhraseSaved(smId);
              return (
                <div
                  key={p.id}
                  className="rounded-xl border border-border/70 bg-background/60 p-3.5 space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <p className="text-sm sm:text-base leading-relaxed flex-1 min-w-0 break-words">
                      {p.textEn}
                    </p>
                    <div className="flex items-center gap-1 shrink-0 self-end sm:self-start">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label="Dëgjo paragrafin"
                        onClick={() =>
                          speakEnglish(p.textEn, { accent, rate })
                        }
                      >
                        <Volume2 className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant={saved ? "secondary" : "outline"}
                        size="sm"
                        disabled={saved || isSavingSrs}
                        onClick={() => handleSaveParagraph(smId)}
                        className="h-8 px-2 text-[11px] gap-1"
                      >
                        {saved ? (
                          <>
                            <BookmarkCheck className="size-3.5 text-emerald-600" />
                            Fjali në SRS
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="size-3.5" />+ Fjali
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                  {showTranslations && (
                    <p className="text-xs sm:text-sm text-muted-foreground rounded-lg bg-muted/50 px-3 py-2">
                      {p.translationSq}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Key Vocabulary Bar */}
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 space-y-2">
            <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
              Fjalë kyçe ({activeBlock.cefrLabel}):
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {activeBlock.keyWords.map((kw) => (
                <div
                  key={kw.word}
                  className="flex items-center justify-between gap-2 rounded-lg bg-background/70 px-2.5 py-1.5 text-xs border border-border/60"
                >
                  <span>
                    <strong className="text-foreground">{kw.word}</strong> —{" "}
                    <span className="text-muted-foreground">{kw.meaningSq}</span>
                  </span>
                  <button
                    type="button"
                    aria-label={`Dëgjo ${kw.word}`}
                    onClick={() =>
                      speakEnglish(kw.word, { accent, rate: 0.95 })
                    }
                    className="p-1 text-muted-foreground hover:text-foreground"
                  >
                    <Volume2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Comprehension Quiz */}
          <div className="space-y-3 pt-2 border-t border-border/60">
            <h2 className="text-base font-bold">Kuizi i kuptimit</h2>
            {current.quiz.map((q, qIdx) => {
              const chosen = answers[q.id];
              const outcome = quizResult?.feedbacks.find((f) => f.id === q.id);

              return (
                <div
                  key={q.id}
                  className="rounded-xl border border-border bg-background/60 p-3.5 space-y-2.5"
                >
                  <p className="text-xs sm:text-sm font-semibold">
                    {qIdx + 1}. {q.questionSq}
                  </p>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {q.options.map((opt, oIdx) => (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={Boolean(quizResult)}
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))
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
                  {outcome && (
                    <div
                      className={cn(
                        "rounded-lg px-3 py-2 text-xs flex items-start gap-2",
                        outcome.correct
                          ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                          : "bg-rose-500/10 text-rose-800 dark:text-rose-300"
                      )}
                    >
                      {outcome.correct ? (
                        <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="size-4 shrink-0 mt-0.5" />
                      )}
                      <span>{outcome.explanationSq}</span>
                    </div>
                  )}
                </div>
              );
            })}

            {quizResult ? (
              <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-3.5 py-2 text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                <Sparkles className="size-4" />
                Rezultati: {quizResult.correctCount}/{quizResult.totalCount} (
                {quizResult.scorePercent ?? 0}%) • +{quizResult.xpEarned} XP
              </div>
            ) : (
              <Button
                type="button"
                disabled={
                  Object.keys(answers).length < current.quiz.length ||
                  isSubmitting
                }
                onClick={handleSubmitQuiz}
                className="gap-1.5"
              >
                <CheckCircle2 className="size-4" />
                {isSubmitting
                  ? "Duke vlerësuar..."
                  : `Dorëzo kuizin (+${current.xp} XP)`}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
