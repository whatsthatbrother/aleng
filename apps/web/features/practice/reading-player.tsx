"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Languages,
  Sparkles,
  Square,
  Volume2,
  XCircle,
} from "lucide-react";
import type { ReadingData, ReadingGlossaryEntry } from "@aleng/content";
import {
  addGuestSrsItem,
  addGuestSrsVocabItem,
  makeSrsCardKey,
  recordGuestPracticeCompletion,
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import {
  speakEnglish,
  speakEnglishAsync,
  stopSpeaking,
} from "@/lib/speech/tts";
import {
  completePracticeAction,
  saveGlossaryWordToSrsAction,
} from "@/features/practice/actions";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface ReadingPlayerProps {
  reading: ReadingData;
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
  serverSavedSrsIds: string[];
  serverSavedPhraseIds: string[];
}

export function ReadingPlayer({
  reading,
  isAuthenticated,
  initialAccent,
  serverSavedSrsIds,
  serverSavedPhraseIds,
}: ReadingPlayerProps) {
  const guest = useGuestState();
  const [accentOverride, setAccentOverride] = useState<AccentPref | null>(
    initialAccent ?? null
  );
  const accent: AccentPref = accentOverride ?? guest.accentPref;

  const [rate, setRate] = useState<0.75 | 1>(1);
  const [isPlayingAll, setIsPlayingAll] = useState(false);
  const [showTranslations, setShowTranslations] = useState(false);
  const [selectedWord, setSelectedWord] =
    useState<ReadingGlossaryEntry | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>(serverSavedSrsIds);
  const [savedPhraseIds, setSavedPhraseIds] =
    useState<string[]>(serverSavedPhraseIds);
  const [isSavingSrs, startSrsTransition] = useTransition();

  // Quiz state
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [completedResult, setCompletedResult] = useState<{
    xpEarned: number;
    accuracyPercent: number;
    savedToCloud: boolean;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) {
      saveGuestPrefs({ accentPref: next });
    }
  };

  const handleTogglePlayAll = async () => {
    if (isPlayingAll) {
      stopSpeaking();
      setIsPlayingAll(false);
      return;
    }
    setIsPlayingAll(true);
    try {
      const fullText = reading.paragraphs.map((p) => p.textEn).join(" ");
      await speakEnglishAsync(fullText, { accent, rate });
    } finally {
      setIsPlayingAll(false);
    }
  };

  const isWordInSrs = (entryId: string) => {
    if (isAuthenticated) {
      return savedIds.includes(entryId);
    }
    return Boolean(guest.srsCards[makeSrsCardKey("vocab", entryId)]);
  };

  const handleSaveGlossaryWord = (entry: ReadingGlossaryEntry) => {
    if (!isAuthenticated) {
      addGuestSrsVocabItem(entry.id);
      return;
    }
    startSrsTransition(async () => {
      const res = await saveGlossaryWordToSrsAction({ itemId: entry.id });
      if (res.saved) {
        setSavedIds((prev) =>
          prev.includes(entry.id) ? prev : [...prev, entry.id]
        );
      }
    });
  };

  const isPhraseInSrs = (phraseId: string) => {
    if (isAuthenticated) {
      return savedPhraseIds.includes(phraseId);
    }
    return Boolean(guest.srsCards[makeSrsCardKey("phrase", phraseId)]);
  };

  const handleSaveParagraphPhrase = (phraseId: string) => {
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

  const glossaryByLower = new Map<string, ReadingGlossaryEntry>();
  for (const g of reading.glossary) {
    glossaryByLower.set(g.word.toLowerCase(), g);
  }
  const escapedWords = reading.glossary
    .map((g) => g.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .sort((a, b) => b.length - a.length);
  const wordMatcher =
    escapedWords.length > 0
      ? new RegExp(`(\\b(?:${escapedWords.join("|")})\\b)`, "gi")
      : null;

  const renderInteractiveParagraph = (text: string) => {
    if (!wordMatcher) return text;
    const parts = text.split(wordMatcher);
    return parts.map((part, idx) => {
      const match = glossaryByLower.get(part.toLowerCase());
      if (!match) {
        return <span key={idx}>{part}</span>;
      }
      const isSelected = selectedWord?.id === match.id;
      return (
        <button
          key={idx}
          type="button"
          onClick={() => {
            setSelectedWord(match);
            speakEnglish(match.word, { accent, rate: 0.9 });
          }}
          className={cn(
            "inline rounded px-1 py-0.5 font-semibold underline decoration-emerald-500/70 decoration-2 underline-offset-4 transition-colors",
            isSelected
              ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950"
              : "bg-emerald-500/10 text-emerald-900 hover:bg-emerald-500/20 dark:text-emerald-200"
          )}
        >
          {part}
        </button>
      );
    });
  };

  const allQuizChecked = reading.quiz.every((q) => checkedIds[q.id]);

  const handleFinishReading = async () => {
    if (!allQuizChecked || isSubmitting || completedResult) return;
    const correctCount = reading.quiz.filter(
      (q) => answers[q.id] === q.correctIndex
    ).length;
    const score = reading.quiz.length > 0 ? correctCount / reading.quiz.length : 1;
    const accuracyPercent = Math.round(score * 100);

    setIsSubmitting(true);
    try {
      if (isAuthenticated) {
        const res = await completePracticeAction({
          id: reading.id,
          kind: "reading",
          answers,
        });
        setCompletedResult({
          xpEarned: res.xpEarned,
          accuracyPercent: res.accuracyPercent ?? accuracyPercent,
          savedToCloud: res.savedToCloud,
        });
      } else {
        const res = recordGuestPracticeCompletion({
          id: reading.id,
          kind: "reading",
          score,
          xp: reading.xp,
        });
        setCompletedResult({
          xpEarned: res.xpEarned,
          accuracyPercent,
          savedToCloud: false,
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/practice"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Praktika
        </Link>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setRate((r) => (r === 1 ? 0.75 : 1))}
            className="rounded-lg border border-border/80 bg-card px-2.5 py-1 text-xs font-bold hover:border-emerald-500/50"
          >
            {rate}x
          </button>
          <button
            type="button"
            onClick={toggleAccent}
            className="rounded-lg border border-border/80 bg-card px-2.5 py-1 text-xs font-bold hover:border-emerald-500/50"
          >
            {accent === "US" ? "EN · US" : "EN · UK"}
          </button>
        </div>
      </div>

      {/* Title & Audio Controls */}
      <Card className="border-emerald-500/30 bg-gradient-to-br from-emerald-50/70 via-card to-card dark:from-emerald-950/30">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="secondary" className="text-xs font-bold">
              {reading.cefr} • Lexim
            </Badge>
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              +{reading.xp} XP
            </span>
          </div>
          <CardTitle className="text-xl mt-1">{reading.titleSq}</CardTitle>
          <CardDescription className="text-sm font-medium text-foreground/80">
            {reading.titleEn}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={handleTogglePlayAll}
            className="bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 font-semibold"
          >
            {isPlayingAll ? (
              <>
                <Square className="mr-1.5 h-3.5 w-3.5 fill-current" />
                Ndalo audion
              </>
            ) : (
              <>
                <Volume2 className="mr-1.5 h-4 w-4" />
                Dëgjo tekstin
              </>
            )}
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowTranslations((s) => !s)}
          >
            <Languages className="mr-1.5 h-4 w-4" />
            {showTranslations
              ? "Fshih përkthimin shqip"
              : "Shfaq përkthimin shqip"}
          </Button>
        </CardContent>
      </Card>

      {/* Selected Glossary Popover Card */}
      {selectedWord && (
        <Card
          data-testid="glossary-popover"
          className="border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 shadow-sm"
        >
          <CardContent className="p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-extrabold">
                    {selectedWord.word}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      speakEnglish(selectedWord.word, { accent, rate })
                    }
                    className="rounded-lg border border-border bg-background p-1 text-emerald-700 dark:text-emerald-400"
                    aria-label={`Dëgjo ${selectedWord.word}`}
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="font-mono text-xs text-muted-foreground">
                  {accent === "US" ? selectedWord.ipaUs : selectedWord.ipaUk}
                </p>
              </div>

              <Button
                type="button"
                size="sm"
                variant={isWordInSrs(selectedWord.id) ? "secondary" : "default"}
                disabled={isWordInSrs(selectedWord.id) || isSavingSrs}
                onClick={() => handleSaveGlossaryWord(selectedWord)}
                className={cn(
                  "text-xs font-semibold",
                  !isWordInSrs(selectedWord.id) &&
                    "bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950"
                )}
              >
                {isWordInSrs(selectedWord.id) ? (
                  <>
                    <BookmarkCheck className="mr-1.5 h-3.5 w-3.5" />
                    Në Përsëritje ✓
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="mr-1.5 h-3.5 w-3.5" />
                    + Shto në Përsëritje
                  </>
                )}
              </Button>
            </div>

            <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
              {selectedWord.meaningSq}
            </p>
            <div className="rounded-lg border border-border/60 bg-background/70 p-2.5 text-xs space-y-0.5">
              <p className="font-medium">{selectedWord.exampleEn}</p>
              <p className="text-muted-foreground">{selectedWord.exampleSq}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Story Body */}
      <Card className="border-border/70">
        <CardContent className="p-4 sm:p-5 space-y-4">
          <p className="text-xs text-muted-foreground">
            Kliko mbi fjalët e nënvizuara me të gjelbër për të parë kuptimin,
            shqiptimin dhe për t&apos;i shtuar në SRS.
          </p>

          {reading.paragraphs.map((para, paraIdx) => {
            const phraseSrsId = `sm-read-${reading.id}-${paraIdx}`;
            const phraseSaved = isPhraseInSrs(phraseSrsId);
            return (
              <div key={para.id} className="space-y-1.5">
                <div className="flex flex-col sm:flex-row sm:items-start gap-2">
                  <p className="text-base leading-relaxed flex-1 min-w-0 break-words">
                    {renderInteractiveParagraph(para.textEn)}
                  </p>
                  <div className="mt-1 shrink-0 self-end sm:self-start flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => speakEnglish(para.textEn, { accent, rate })}
                      className="rounded-lg border border-border/70 p-1.5 text-muted-foreground hover:text-emerald-700"
                      aria-label="Dëgjo paragrafin"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={phraseSaved || isSavingSrs}
                      onClick={() => handleSaveParagraphPhrase(phraseSrsId)}
                      title="Sentence Mining: ruaj paragrafin në SRS"
                      className={cn(
                        "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors",
                        phraseSaved
                          ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "border-border/70 text-muted-foreground hover:text-foreground hover:bg-muted"
                      )}
                    >
                      {phraseSaved ? (
                        <>
                          <BookmarkCheck className="h-3.5 w-3.5" />
                          Fjali në SRS
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-3.5" />+ Fjali
                        </>
                      )}
                    </button>
                  </div>
                </div>
                {showTranslations && (
                  <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs sm:text-sm text-muted-foreground">
                    {para.translationSq}
                  </p>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Comprehension Quiz */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold">Kuizi i të kuptuarit</h2>
        {reading.quiz.map((q, qIdx) => {
          const picked = answers[q.id];
          const isChecked = Boolean(checkedIds[q.id]);
          const isCorrect = picked === q.correctIndex;

          return (
            <Card key={q.id} className="border-border/70">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm sm:text-base">
                  {qIdx + 1}. {q.promptSq}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                <div className="grid gap-2">
                  {q.options.map((opt, idx) => {
                    const selected = picked === idx;
                    const showRight = isChecked && idx === q.correctIndex;
                    const showWrong =
                      isChecked && selected && idx !== q.correctIndex;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isChecked}
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: idx }))
                        }
                        className={cn(
                          "w-full rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-colors",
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

                {!isChecked ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={picked === undefined}
                    onClick={() =>
                      setCheckedIds((prev) => ({ ...prev, [q.id]: true }))
                    }
                    className="bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 font-semibold"
                  >
                    Kontrollo
                  </Button>
                ) : (
                  <div
                    className={cn(
                      "rounded-xl border px-3 py-2 text-xs space-y-1",
                      isCorrect
                        ? "border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200"
                        : "border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200"
                    )}
                  >
                    <p className="font-bold flex items-center gap-1.5">
                      {isCorrect ? (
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
                    <p>{q.explanationSq}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Finish / Completed Banner */}
      {!completedResult ? (
        <Button
          type="button"
          size="lg"
          disabled={!allQuizChecked || isSubmitting}
          onClick={handleFinishReading}
          className="w-full h-12 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 font-bold text-base"
        >
          {isSubmitting
            ? "Duke ruajtur..."
            : `Përfundo leximin (+${reading.xp} XP)`}
        </Button>
      ) : (
        <Card className="border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40">
          <CardContent className="p-5 text-center space-y-3">
            <Sparkles className="mx-auto h-8 w-8 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-xl font-extrabold">
              Leximi u përfundua! +{completedResult.xpEarned} XP
            </h3>
            <p className="text-sm text-muted-foreground">
              Saktësia në kuiz: {completedResult.accuracyPercent}%{" "}
              {completedResult.savedToCloud
                ? "• Ruajtur në Supabase"
                : "• Ruajtur lokalisht"}
            </p>
            <Link
              href="/practice"
              className={cn(
                buttonVariants({ size: "lg" }),
                "w-full h-11 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 font-semibold"
              )}
            >
              Kthehu te Praktika
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
