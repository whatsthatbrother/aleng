"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  CheckCircle2,
  Clock,
  Eye,
  RotateCcw,
  Sparkles,
  Turtle,
  Volume2,
} from "lucide-react";
import type { SrsCatalog } from "@aleng/content";
import { Rating, type Grade } from "@aleng/core";
import {
  reviewGuestSrsCard,
  type AccentPref,
} from "@/lib/progress/guest-store";
import { speakEnglish } from "@/lib/speech/tts";
import { submitSrsReviewAction } from "./actions";
import { formatIntervalSq, previewRatingIntervals } from "./format-interval";
import type { SrsCardRecord } from "./types";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface SrsSessionProps {
  cards: SrsCardRecord[];
  catalog: SrsCatalog;
  accent: AccentPref;
  isAuthenticated: boolean;
  initialNowIso: string;
  onCardUpdated: (card: SrsCardRecord) => void;
}

const RATING_BUTTONS: Array<{
  grade: Grade;
  keyHint: string;
  label: string;
  style: string;
}> = [
  {
    grade: Rating.Again,
    keyHint: "1",
    label: "Përsëri",
    style:
      "border-rose-500/40 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25",
  },
  {
    grade: Rating.Hard,
    keyHint: "2",
    label: "Vështirë",
    style:
      "border-amber-500/40 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25",
  },
  {
    grade: Rating.Good,
    keyHint: "3",
    label: "Mirë",
    style:
      "border-emerald-500/40 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25",
  },
  {
    grade: Rating.Easy,
    keyHint: "4",
    label: "Lehtë",
    style:
      "border-sky-500/40 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:bg-sky-500/15 dark:text-sky-200 dark:hover:bg-sky-500/25",
  },
];

export function SrsSession({
  cards,
  catalog,
  accent,
  isAuthenticated,
  initialNowIso,
  onCardUpdated,
}: SrsSessionProps) {
  const [nowMs, setNowMs] = useState<number>(() =>
    new Date(initialNowIso).getTime()
  );
  const [earlyPracticeIds, setEarlyPracticeIds] = useState<string[] | null>(
    null
  );
  const [revealed, setRevealed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sessionReviewedCount, setSessionReviewedCount] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);

  const dueCards = useMemo(
    () =>
      cards
        .filter((c) => new Date(c.due).getTime() <= nowMs)
        .sort((a, b) => new Date(a.due).getTime() - new Date(b.due).getTime()),
    [cards, nowMs]
  );

  const activeQueue = useMemo(() => {
    if (earlyPracticeIds) {
      return earlyPracticeIds
        .map((id) => cards.find((c) => c.id === id))
        .filter((c): c is SrsCardRecord => Boolean(c));
    }
    return dueCards;
  }, [earlyPracticeIds, cards, dueCards]);

  const currentCard = activeQueue[0] ?? null;

  const intervals = useMemo(() => {
    if (!currentCard || !revealed) return null;
    return previewRatingIntervals(currentCard, new Date(nowMs));
  }, [currentCard, revealed, nowMs]);

  const handleRate = useCallback(
    async (grade: Grade) => {
      if (!currentCard || isSubmitting) return;
      setIsSubmitting(true);
      const clickNow = new Date();
      try {
        if (isAuthenticated) {
          const res = await submitSrsReviewAction({
            cardId: currentCard.id,
            rating: grade,
          });
          onCardUpdated(res.updatedCard);
        } else {
          const res = reviewGuestSrsCard(currentCard.id, grade, clickNow);
          if (res) {
            onCardUpdated(res.updatedCard);
          }
        }

        setNowMs(clickNow.getTime());
        setRevealed(false);
        setSessionReviewedCount((n) => n + 1);
        setSessionXp((x) => x + 2);
        if (earlyPracticeIds) {
          setEarlyPracticeIds((prev) =>
            prev ? prev.filter((id) => id !== currentCard.id) : null
          );
        }
      } finally {
        setIsSubmitting(false);
      }
    },
    [currentCard, isSubmitting, isAuthenticated, onCardUpdated, earlyPracticeIds]
  );

  useEffect(() => {
    if (!currentCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!revealed && e.code === "Space") {
        e.preventDefault();
        setRevealed(true);
        return;
      }
      if (revealed && !isSubmitting) {
        if (e.key === "1") void handleRate(Rating.Again);
        if (e.key === "2") void handleRate(Rating.Hard);
        if (e.key === "3") void handleRate(Rating.Good);
        if (e.key === "4") void handleRate(Rating.Easy);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentCard, revealed, isSubmitting, handleRate]);

  if (cards.length === 0) {
    return (
      <Card className="border-border/70">
        <CardHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
            <RotateCcw className="h-5 w-5" />
          </div>
          <CardTitle>Ende s&apos;ke karta për përsëritje</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <p>
            Përfundo mësimin e parë dhe çdo fjalë e frazë e re do të shtohet
            automatikisht këtu për përsëritje me algoritmin FSRS.
          </p>
          <Link
            href="/learn"
            className={cn(
              buttonVariants(),
              "bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold"
            )}
          >
            Shko te Mëso
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (!currentCard) {
    const upcoming = [...cards]
      .sort((a, b) => new Date(a.due).getTime() - new Date(b.due).getTime())
      .slice(0, 5);

    return (
      <div className="space-y-4">
        <Card className="border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/20">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold text-sm">
              <CheckCircle2 className="h-5 w-5" />
              Bravo! Të gjitha përsëritjet e sotme u kryen
            </div>
            <CardTitle className="text-lg pt-1">
              {sessionReviewedCount > 0
                ? `Përsërite ${sessionReviewedCount} karta (+${sessionXp} XP)`
                : "Nuk ke karta në pritje për momentin"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Ke gjithsej <strong>{cards.length}</strong> karta aktive në
              sistemin FSRS. Mund t&apos;i ushtrosh edhe para kohe nëse do.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setEarlyPracticeIds(cards.map((c) => c.id));
                setRevealed(false);
              }}
              className="font-semibold"
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              Ushtro herët ({cards.length} karta)
            </Button>
          </CardContent>
        </Card>

        <Card className="border-border/70">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              Përsëritjet e ardhshme
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {upcoming.map((c) => {
              const vocab =
                c.itemType === "vocab" ? catalog.vocabById[c.itemId] : undefined;
              const phrase =
                c.itemType === "phrase"
                  ? catalog.phrasesById[c.itemId]
                  : undefined;
              const label = vocab?.lemma ?? phrase?.textEn ?? c.itemId;
              return (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-xl border border-border/60 bg-background/50 px-3 py-2 text-xs"
                >
                  <span className="font-semibold">{label}</span>
                  <span className="text-muted-foreground">
                    {formatIntervalSq(new Date(c.due), new Date(nowMs))}
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    );
  }

  const vocab =
    currentCard.itemType === "vocab"
      ? catalog.vocabById[currentCard.itemId]
      : undefined;
  const phrase =
    currentCard.itemType === "phrase"
      ? catalog.phrasesById[currentCard.itemId]
      : undefined;

  const frontText = vocab?.lemma ?? phrase?.textEn ?? currentCard.itemId;
  const ipa = vocab ? (accent === "UK" ? vocab.ipaUk : vocab.ipaUs) : null;
  const badgeText = vocab?.pos ?? phrase?.register ?? currentCard.itemType;
  const meaningSq =
    vocab?.senses[0]?.meaningSq ?? phrase?.meaningSq ?? "Përkthim";
  const exampleEn = vocab?.senses[0]?.exampleEn ?? phrase?.exampleEn ?? "";
  const exampleSq = vocab?.senses[0]?.exampleSq ?? phrase?.exampleSq ?? "";
  const contextNote = phrase?.contextSq ?? null;
  const collocations = vocab?.senses[0]?.collocations ?? [];

  const totalRemaining = activeQueue.length;
  const totalSession = sessionReviewedCount + totalRemaining;
  const progressPct =
    totalSession > 0
      ? Math.round((sessionReviewedCount / totalSession) * 100)
      : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <span>{totalRemaining} karta në radhë</span>
          {sessionXp > 0 && (
            <Badge
              variant="secondary"
              className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
            >
              <Sparkles className="mr-1 h-3 w-3" />+{sessionXp} XP
            </Badge>
          )}
        </div>
        <span className="text-xs font-mono text-muted-foreground">
          {earlyPracticeIds ? "Praktikë e hershme" : "FSRS ditor"}
        </span>
      </div>

      <Progress value={progressPct} className="h-2" />

      <Card className="border-emerald-500/30 shadow-md">
        <CardHeader className="space-y-3 pb-3">
          <div className="flex items-center justify-between">
            <Badge variant="outline" className="text-[11px] uppercase">
              {badgeText}
            </Badge>
            {ipa && (
              <span className="font-mono text-xs text-muted-foreground">
                {accent} {ipa}
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <CardTitle className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {frontText}
            </CardTitle>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                type="button"
                size="icon"
                variant="secondary"
                onClick={() => speakEnglish(frontText, { accent, rate: 1 })}
                aria-label="Dëgjo"
              >
                <Volume2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                onClick={() => speakEnglish(frontText, { accent, rate: 0.7 })}
                aria-label="Dëgjo ngadalë"
              >
                <Turtle className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {!revealed ? (
            <Button
              type="button"
              onClick={() => setRevealed(true)}
              className="w-full h-12 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold text-base"
            >
              <Eye className="mr-2 h-4 w-4" />
              Zbulo përgjigjen
            </Button>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4 pt-2 border-t border-border/70"
            >
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                  Kuptimi në shqip
                </p>
                <p className="text-xl font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                  {meaningSq}
                </p>
              </div>

              {contextNote && (
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {contextNote}
                </p>
              )}

              {exampleEn && (
                <div className="rounded-xl border border-border/70 bg-muted/40 p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium">&ldquo;{exampleEn}&rdquo;</p>
                    <button
                      type="button"
                      onClick={() =>
                        speakEnglish(exampleEn, { accent, rate: 1 })
                      }
                      className="rounded-lg p-1 text-muted-foreground hover:text-emerald-600 dark:hover:text-emerald-400"
                      aria-label="Dëgjo shembullin"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground">{exampleSq}</p>
                </div>
              )}

              {collocations.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {collocations.map((col) => (
                    <Badge key={col} variant="secondary" className="text-[11px]">
                      {col}
                    </Badge>
                  ))}
                </div>
              )}

              <div className="space-y-2 pt-1">
                <p className="text-xs font-medium text-muted-foreground">
                  Sa mirë e mbajte mend?
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {RATING_BUTTONS.map((btn) => (
                    <button
                      key={btn.grade}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleRate(btn.grade)}
                      className={cn(
                        "rounded-xl border p-2.5 text-center transition-all active:scale-95 disabled:opacity-50",
                        btn.style
                      )}
                    >
                      <div className="text-sm font-bold">{btn.label}</div>
                      <div className="text-[11px] opacity-85">
                        {intervals ? intervals[btn.grade] : ""}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
