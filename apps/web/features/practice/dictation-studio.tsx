"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Eye,
  Headphones,
  Lightbulb,
  Sparkles,
  Volume2,
} from "lucide-react";
import type { DictationItem } from "@aleng/content";
import {
  saveGlossaryWordToSrsAction,
  submitDictationAction,
  type SubmitDictationResult,
} from "@/features/practice/actions";
import {
  addGuestSrsItem,
  makeSrsCardKey,
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import { speakEnglish, stopSpeaking } from "@/lib/speech/tts";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface DictationStudioProps {
  dictations: DictationItem[];
  dailyIndex: number;
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
  serverSavedPhraseIds: string[];
}

type CefrFilter = "all" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
const CEFR_FILTERS: CefrFilter[] = ["all", "A1", "A2", "B1", "B2", "C1", "C2"];

export function DictationStudio({
  dictations,
  dailyIndex,
  isAuthenticated,
  initialAccent,
  serverSavedPhraseIds,
}: DictationStudioProps) {
  const guest = useGuestState();
  const [accentOverride, setAccentOverride] = useState<AccentPref | null>(
    initialAccent ?? null
  );
  const accent: AccentPref = accentOverride ?? guest.accentPref;

  const [cefrFilter, setCefrFilter] = useState<CefrFilter>("all");
  const [activeId, setActiveId] = useState<string>(
    dictations[dailyIndex]?.id ?? dictations[0]?.id ?? ""
  );
  const [rate, setRate] = useState<0.75 | 1>(1);
  const [userInput, setUserInput] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [result, setResult] = useState<SubmitDictationResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [savedPhraseIds, setSavedPhraseIds] =
    useState<string[]>(serverSavedPhraseIds);
  const [isSavingSrs, startSrsTransition] = useTransition();

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const filtered = useMemo(
    () =>
      cefrFilter === "all"
        ? dictations
        : dictations.filter((d) => d.cefr === cefrFilter),
    [dictations, cefrFilter]
  );

  const currentIndex = Math.max(
    0,
    filtered.findIndex((d) => d.id === activeId)
  );
  const current = filtered[currentIndex] ?? filtered[0];
  const dailyId = dictations[dailyIndex]?.id;

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) {
      saveGuestPrefs({ accentPref: next });
    }
  };

  const selectDictation = (id: string) => {
    stopSpeaking();
    setActiveId(id);
    setUserInput("");
    setShowHint(false);
    setResult(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!current || !userInput.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await submitDictationAction({
        dictationId: current.id,
        userInput,
      });
      setResult(res);
    } finally {
      setIsSubmitting(false);
    }
  };

  const sentenceSrsId = current ? `sm-dict-${current.id}` : "";
  const isSaved = current
    ? isAuthenticated
      ? savedPhraseIds.includes(sentenceSrsId)
      : Boolean(guest.srsCards[makeSrsCardKey("phrase", sentenceSrsId)])
    : false;

  const handleSaveSentence = () => {
    if (!current) return;
    if (!isAuthenticated) {
      addGuestSrsItem("phrase", sentenceSrsId);
      return;
    }
    startSrsTransition(async () => {
      const res = await saveGlossaryWordToSrsAction({
        itemId: sentenceSrsId,
        itemType: "phrase",
      });
      if (res.saved) {
        setSavedPhraseIds((prev) =>
          prev.includes(sentenceSrsId) ? prev : [...prev, sentenceSrsId]
        );
      }
    });
  };

  const handleNext = () => {
    if (filtered.length === 0) return;
    const nextItem = filtered[(currentIndex + 1) % filtered.length];
    if (nextItem) selectDictation(nextItem.id);
  };

  if (!current) {
    return null;
  }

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
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-sky-300 bg-sky-500/10 border border-sky-500/20 px-2.5 py-1 rounded-full mb-2">
          <Headphones className="size-3.5" />
          Diktati Ditor (Daily Dictation)
        </div>
        <h1 className="text-2xl font-bold tracking-tight">
          Dëgjo dhe shkruaj saktë fjalinë
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Stërvit veshin me Zë AI për fjalët e lidhura, shkronjat e heshtura dhe
          drejtshkrimin e saktë.
        </p>
      </div>

      {/* CEFR Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {CEFR_FILTERS.map((lvl) => (
          <button
            key={lvl}
            type="button"
            onClick={() => {
              setCefrFilter(lvl);
              const firstMatch =
                lvl === "all"
                  ? dictations[0]
                  : dictations.find((d) => d.cefr === lvl);
              if (firstMatch) selectDictation(firstMatch.id);
            }}
            className={cn(
              "px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors",
              cefrFilter === lvl
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card border-border text-muted-foreground hover:bg-muted"
            )}
          >
            {lvl === "all" ? `Të gjitha (${dictations.length})` : lvl}
          </button>
        ))}
      </div>

      {/* Main Dictation Card */}
      <Card className="border-sky-500/30 bg-card/90">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{current.cefr}</Badge>
              <span className="text-sm font-semibold">{current.topicSq}</span>
              {current.id === dailyId && (
                <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">
                  Diktati i Ditës
                </Badge>
              )}
            </div>
            <span className="text-xs text-muted-foreground">
              {currentIndex + 1} / {filtered.length} • +{current.xp} XP
            </span>
          </div>
          <CardTitle className="sr-only">Ushtrimi i diktatit</CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Audio controls */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              onClick={() =>
                speakEnglish(current.sentenceEn, { accent, rate })
              }
              className="gap-2"
            >
              <Volume2 className="size-4" />
              Dëgjo fjalinë
            </Button>

            <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
              {([0.75, 1] as const).map((spd) => (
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

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowHint((h) => !h)}
              className="gap-1.5"
            >
              <Lightbulb className="size-3.5 text-amber-500" />
              {showHint ? "Fshih ndihmën" : "Ndihmë drejtshkrimi"}
            </Button>
          </div>

          {showHint && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-50/70 dark:bg-amber-950/25 p-3 text-xs sm:text-sm">
              <span className="font-bold text-amber-800 dark:text-amber-300">
                Kujdes:{" "}
              </span>
              {current.hintSq}
            </div>
          )}

          {/* Input form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            <textarea
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              rows={3}
              placeholder="Shkruaj çfarë dëgjove në anglisht..."
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm sm:text-base shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="submit"
                disabled={!userInput.trim() || isSubmitting}
                className="gap-1.5"
              >
                <CheckCircle2 className="size-4" />
                {isSubmitting ? "Duke kontrolluar..." : "Kontrollo diktatin"}
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleNext}
                className="gap-1"
              >
                Fjalia tjetër
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
          </form>

          {/* Result & Token Diff */}
          {result && (
            <div className="space-y-3 pt-2 border-t border-border/60">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Sparkles className="size-4 text-emerald-600 dark:text-emerald-400" />
                  Saktësia: {result.accuracyPercent ?? 0}% • +{result.xpEarned} XP
                </div>
                <Button
                  type="button"
                  variant={isSaved ? "secondary" : "outline"}
                  size="sm"
                  disabled={isSaved || isSavingSrs}
                  onClick={handleSaveSentence}
                  className="gap-1.5 h-8 text-xs"
                >
                  {isSaved ? (
                    <>
                      <BookmarkCheck className="size-3.5 text-emerald-600" />
                      Fjali në SRS
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="size-3.5" />+ Ruaj fjalinë në SRS
                    </>
                  )}
                </Button>
              </div>

              {/* Word-by-word visual diff */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                  <Eye className="size-3.5" />
                  Krahasimi fjalë për fjalë:
                </p>
                <div className="flex flex-wrap gap-1.5 rounded-xl bg-muted/40 p-3 break-words">
                  {result.evaluation.tokens.map((tok, i) => {
                    if (tok.status === "exact") {
                      return (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-md text-xs sm:text-sm font-medium bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30"
                        >
                          {tok.expected}
                        </span>
                      );
                    }
                    if (tok.status === "close") {
                      return (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-md text-xs sm:text-sm font-medium bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30"
                          title={`Shkrove: ${tok.typed}`}
                        >
                          {tok.expected}{" "}
                          <span className="opacity-70 line-through text-[11px]">
                            ({tok.typed})
                          </span>
                        </span>
                      );
                    }
                    if (tok.status === "missing") {
                      return (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-md text-xs sm:text-sm font-medium bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30"
                        >
                          + {tok.expected}
                        </span>
                      );
                    }
                    return (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded-md text-xs sm:text-sm font-medium bg-rose-500/10 text-rose-700 dark:text-rose-400 line-through border border-rose-500/20"
                      >
                        {tok.typed}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl bg-muted/50 p-3 text-xs sm:text-sm space-y-1">
                <p className="font-semibold text-foreground">
                  Fjalia e plotë: &ldquo;{result.sentenceEn}&rdquo;
                </p>
                <p className="text-muted-foreground">{result.translationSq}</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Selector list */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-muted-foreground">
          Zgjidh diktat tjetër ({filtered.length}):
        </p>
        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
          {filtered.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => selectDictation(item.id)}
              className={cn(
                "text-left rounded-xl border p-3 transition-colors",
                item.id === current.id
                  ? "border-sky-500/60 bg-sky-50/70 dark:bg-sky-950/30"
                  : "border-border bg-card hover:bg-muted/50"
              )}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <Badge variant="outline" className="text-[10px]">
                  {item.cefr}
                </Badge>
                {item.id === dailyId ? (
                  <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                    I ditës
                  </span>
                ) : (
                  <span className="text-[10px] text-muted-foreground">
                    #{idx + 1}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm font-medium truncate">
                {item.topicSq}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
