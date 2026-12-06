"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Eye,
  EyeOff,
  Headphones,
  Languages,
  Sparkles,
  Square,
  Volume2,
  XCircle,
} from "lucide-react";
import type { DialogueData } from "@aleng/content";
import {
  addGuestSrsItem,
  makeSrsCardKey,
  recordGuestPracticeCompletion,
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import {
  prefetchEnglishAudio,
  speakEnglish,
  speakEnglishAsync,
  stopSpeaking,
  type VoicePersona,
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

interface DialoguePlayerProps {
  dialogue: DialogueData;
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
  serverSavedPhraseIds: string[];
}

const speeds = [0.75, 1, 1.15] as const;

export function DialoguePlayer({
  dialogue,
  isAuthenticated,
  initialAccent,
  serverSavedPhraseIds,
}: DialoguePlayerProps) {
  const guest = useGuestState();
  const [accentOverride, setAccentOverride] = useState<AccentPref | null>(
    initialAccent ?? null
  );
  const accent: AccentPref = accentOverride ?? guest.accentPref;

  const [rate, setRate] = useState<(typeof speeds)[number]>(1);
  const [blindMode, setBlindMode] = useState(false);
  const [showTranslations, setShowTranslations] = useState(false);
  const [activeLineId, setActiveLineId] = useState<string | null>(null);
  const [isPlayingAll, setIsPlayingAll] = useState(false);
  const [savedPhraseIds, setSavedPhraseIds] =
    useState<string[]>(serverSavedPhraseIds);
  const [isSavingSrs, startSrsTransition] = useTransition();
  const cancelledRef = useRef(false);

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
      cancelledRef.current = true;
      stopSpeaking();
    };
  }, []);

  const speakerMap = new Map(dialogue.speakers.map((s) => [s.id, s]));

  const isLineSaved = (phraseId: string) =>
    isAuthenticated
      ? savedPhraseIds.includes(phraseId)
      : Boolean(guest.srsCards[makeSrsCardKey("phrase", phraseId)]);

  const handleSaveLinePhrase = (phraseId: string) => {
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

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) {
      saveGuestPrefs({ accentPref: next });
    }
  };

  const handleTogglePlayAll = async () => {
    if (isPlayingAll) {
      cancelledRef.current = true;
      stopSpeaking();
      setIsPlayingAll(false);
      setActiveLineId(null);
      return;
    }

    cancelledRef.current = false;
    setIsPlayingAll(true);
    try {
      for (let i = 0; i < dialogue.transcript.length; i++) {
        if (cancelledRef.current) break;
        const line = dialogue.transcript[i]!;
        const isSecond =
          dialogue.speakers[1]?.id === line.speakerId || i % 2 === 1;
        const voice: VoicePersona = isSecond ? "male" : "female";

        const nextLine = dialogue.transcript[i + 1];
        if (nextLine) {
          const nextIsSecond =
            dialogue.speakers[1]?.id === nextLine.speakerId ||
            (i + 1) % 2 === 1;
          prefetchEnglishAudio(nextLine.textEn, {
            accent,
            rate,
            voice: nextIsSecond ? "male" : "female",
          });
        }

        setActiveLineId(line.id);
        await speakEnglishAsync(line.textEn, { accent, rate, voice });
      }
    } finally {
      setIsPlayingAll(false);
      setActiveLineId(null);
    }
  };

  const allQuizChecked = dialogue.quiz.every((q) => checkedIds[q.id]);

  const handleFinish = async () => {
    if (!allQuizChecked || isSubmitting || completedResult) return;
    const correctCount = dialogue.quiz.filter(
      (q) => answers[q.id] === q.correctIndex
    ).length;
    const score =
      dialogue.quiz.length > 0 ? correctCount / dialogue.quiz.length : 1;
    const accuracyPercent = Math.round(score * 100);

    setIsSubmitting(true);
    try {
      if (isAuthenticated) {
        const res = await completePracticeAction({
          id: dialogue.id,
          kind: "dialogue",
          answers,
        });
        setCompletedResult({
          xpEarned: res.xpEarned,
          accuracyPercent: res.accuracyPercent ?? accuracyPercent,
          savedToCloud: res.savedToCloud,
        });
      } else {
        const res = recordGuestPracticeCompletion({
          id: dialogue.id,
          kind: "dialogue",
          score,
          xp: dialogue.xp,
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
          {speeds.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setRate(s)}
              className={cn(
                "rounded-lg border px-2 py-1 text-xs font-bold",
                rate === s
                  ? "border-sky-500 bg-sky-500/15 text-sky-800 dark:text-sky-300"
                  : "border-border/80 bg-card text-muted-foreground"
              )}
            >
              {s}x
            </button>
          ))}
          <button
            type="button"
            onClick={toggleAccent}
            className="rounded-lg border border-border/80 bg-card px-2.5 py-1 text-xs font-bold hover:border-sky-500/50"
          >
            {accent === "US" ? "EN · US" : "EN · UK"}
          </button>
        </div>
      </div>

      {/* Title Card */}
      <Card className="border-sky-500/30 bg-gradient-to-br from-sky-50/70 via-card to-card dark:from-sky-950/30">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="secondary" className="text-xs font-bold">
              {dialogue.cefr} • Dëgjim
            </Badge>
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              +{dialogue.xp} XP
            </span>
          </div>
          <CardTitle className="text-xl mt-1">{dialogue.titleSq}</CardTitle>
          <CardDescription>{dialogue.settingSq}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={handleTogglePlayAll}
            className="bg-sky-600 text-white hover:bg-sky-500 dark:bg-sky-500 dark:text-zinc-950 font-semibold"
          >
            {isPlayingAll ? (
              <>
                <Square className="mr-1.5 h-3.5 w-3.5 fill-current" />
                Ndalo dialogun
              </>
            ) : (
              <>
                <Headphones className="mr-1.5 h-4 w-4" />
                Dëgjo dialogun
              </>
            )}
          </Button>

          <Button
            type="button"
            size="sm"
            variant={blindMode ? "secondary" : "outline"}
            onClick={() => setBlindMode((b) => !b)}
          >
            {blindMode ? (
              <>
                <Eye className="mr-1.5 h-4 w-4" />
                Shfaq tekstin
              </>
            ) : (
              <>
                <EyeOff className="mr-1.5 h-4 w-4" />
                Fshih tekstin (Modalitet i verbër)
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
            {showTranslations ? "Fshih shqipen" : "Përkthimi shqip"}
          </Button>
        </CardContent>
      </Card>

      {/* Dialogue Transcript */}
      <div className="space-y-2.5">
        {dialogue.transcript.map((line, idx) => {
          const speaker = speakerMap.get(line.speakerId);
          const isSecondSpeaker =
            dialogue.speakers[1]?.id === line.speakerId || idx % 2 === 1;
          const isActive = activeLineId === line.id;

          return (
            <div
              key={line.id}
              className={cn(
                "rounded-2xl border p-3.5 transition-colors space-y-1.5",
                isSecondSpeaker
                  ? "border-sky-500/30 bg-sky-50/40 dark:bg-sky-950/20"
                  : "border-border/70 bg-card",
                isActive && "ring-2 ring-sky-500 border-sky-500"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-muted-foreground">
                  {speaker?.name ?? line.speakerId} • {speaker?.roleSq ?? ""}
                </span>
                <div className="flex items-center gap-1.5">
                  {!blindMode && (
                    <button
                      type="button"
                      disabled={isLineSaved(`sm-dlg-${dialogue.id}-${line.id}`) || isSavingSrs}
                      onClick={() =>
                        handleSaveLinePhrase(`sm-dlg-${dialogue.id}-${line.id}`)
                      }
                      title="Sentence Mining: ruaj replikën në SRS"
                      className={cn(
                        "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors",
                        isLineSaved(`sm-dlg-${dialogue.id}-${line.id}`)
                          ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "border-border/70 bg-background text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {isLineSaved(`sm-dlg-${dialogue.id}-${line.id}`) ? (
                        <>
                          <BookmarkCheck className="h-3.5 w-3.5" />
                          Në SRS
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-3.5 w-3.5" />+ Fjali
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      speakEnglish(line.textEn, {
                        accent,
                        rate,
                        voice: isSecondSpeaker ? "male" : "female",
                      })
                    }
                    className="rounded-lg border border-border/70 bg-background p-1.5 text-sky-700 dark:text-sky-400"
                    aria-label={`Dëgjo replikën ${idx + 1}`}
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <p
                className={cn(
                  "text-sm sm:text-base font-medium leading-relaxed transition-all",
                  blindMode && "blur-sm select-none"
                )}
              >
                {line.textEn}
              </p>

              {showTranslations && !blindMode && (
                <p className="text-xs text-muted-foreground pt-0.5">
                  {line.translationSq}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Listening Quiz */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold">Kuizi i dëgjimit</h2>
        {dialogue.quiz.map((q, qIdx) => {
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
                            "border-sky-500 bg-sky-500/10 text-sky-900 dark:text-sky-200",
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
                    className="bg-sky-600 text-white hover:bg-sky-500 dark:bg-sky-500 dark:text-zinc-950 font-semibold"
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

      {!completedResult ? (
        <Button
          type="button"
          size="lg"
          disabled={!allQuizChecked || isSubmitting}
          onClick={handleFinish}
          className="w-full h-12 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 font-bold text-base"
        >
          {isSubmitting
            ? "Duke ruajtur..."
            : `Përfundo dëgjimin (+${dialogue.xp} XP)`}
        </Button>
      ) : (
        <Card className="border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40">
          <CardContent className="p-5 text-center space-y-3">
            <Sparkles className="mx-auto h-8 w-8 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-xl font-extrabold">
              Dëgjimi u përfundua! +{completedResult.xpEarned} XP
            </h3>
            <p className="text-sm text-muted-foreground">
              Saktësia: {completedResult.accuracyPercent}%{" "}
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
