"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Mic,
  Sparkles,
  Volume2,
  XCircle,
} from "lucide-react";
import type { PronDrillData } from "@aleng/content";
import {
  recordGuestPracticeCompletion,
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import {
  isSpeechRecognitionSupported,
  listenOnceEnglish,
  scorePronunciationMatch,
} from "@/lib/speech/stt";
import { speakEnglish } from "@/lib/speech/tts";
import { completePracticeAction } from "@/features/practice/actions";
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

interface PronunciationLabProps {
  drill: PronDrillData;
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
}

export function PronunciationLab({
  drill,
  isAuthenticated,
  initialAccent,
}: PronunciationLabProps) {
  const guest = useGuestState();
  const [accentOverride, setAccentOverride] = useState<AccentPref | null>(
    initialAccent ?? null
  );
  const accent: AccentPref = accentOverride ?? guest.accentPref;

  const sttSupported = useSyncExternalStore(
    () => () => {},
    isSpeechRecognitionSupported,
    () => false
  );

  // Minimal pairs ear test state
  const [pairAnswers, setPairAnswers] = useState<Record<string, "A" | "B">>({});
  const [playedTargets, setPlayedTargets] = useState<Record<string, "A" | "B">>(
    {}
  );

  // Spoken/self-check practice state
  const [listeningTarget, setListeningTarget] = useState<string | null>(null);
  const [spokenResults, setSpokenResults] = useState<
    Record<string, { text?: string; score?: number; error?: string; confirmed?: boolean }>
  >({});

  const [completedResult, setCompletedResult] = useState<{
    xpEarned: number;
    scorePercent: number;
    savedToCloud: boolean;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) {
      saveGuestPrefs({ accentPref: next });
    }
  };

  const getPairTarget = (pairId: string, pairIdx: number): "A" | "B" => {
    return playedTargets[pairId] ?? (pairIdx % 2 === 0 ? "A" : "B");
  };

  const handlePlayPairTarget = (
    pairId: string,
    pairIdx: number,
    wordA: string,
    wordB: string
  ) => {
    const target = getPairTarget(pairId, pairIdx);
    setPlayedTargets((prev) => ({ ...prev, [pairId]: target }));
    speakEnglish(target === "A" ? wordA : wordB, { accent, rate: 0.9 });
  };

  const handleMicPractice = async (targetText: string) => {
    setListeningTarget(targetText);
    const res = await listenOnceEnglish(accent);
    setListeningTarget(null);

    if ("error" in res) {
      setSpokenResults((prev) => ({
        ...prev,
        [targetText]: { error: res.error },
      }));
      return;
    }

    const matchScore = scorePronunciationMatch(targetText, res.transcript);
    setSpokenResults((prev) => ({
      ...prev,
      [targetText]: {
        text: res.transcript,
        score: Math.round(matchScore * 100),
        confirmed: matchScore >= 0.65,
      },
    }));
  };

  const pairsChecked = drill.minimalPairs.every((p) => pairAnswers[p.id]);
  const sentencesConfirmed = drill.sentences.every(
    (s) => spokenResults[s.textEn]?.confirmed
  );
  const readyToFinish = pairsChecked && sentencesConfirmed;

  const handleFinish = async () => {
    if (!readyToFinish || isSubmitting || completedResult) return;
    const correctPairs = drill.minimalPairs.filter(
      (p, idx) => pairAnswers[p.id] === getPairTarget(p.id, idx)
    ).length;
    const score =
      drill.minimalPairs.length > 0
        ? correctPairs / drill.minimalPairs.length
        : 1;
    const scorePercent = Math.round(score * 100);

    setIsSubmitting(true);
    try {
      if (isAuthenticated) {
        const res = await completePracticeAction({
          id: drill.id,
          kind: "pron",
          score,
          xp: drill.xp,
          phonemeScores: { [drill.phoneme]: scorePercent },
        });
        setCompletedResult({
          xpEarned: res.xpEarned,
          scorePercent,
          savedToCloud: res.savedToCloud,
        });
      } else {
        const res = recordGuestPracticeCompletion({
          id: drill.id,
          kind: "pron",
          score,
          xp: drill.xp,
        });
        setCompletedResult({
          xpEarned: res.xpEarned,
          scorePercent,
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

        <button
          type="button"
          onClick={toggleAccent}
          className="rounded-lg border border-border/80 bg-card px-2.5 py-1 text-xs font-bold hover:border-amber-500/50"
        >
          {accent === "US" ? "EN · US" : "EN · UK"}
        </button>
      </div>

      {/* Overview & Tip */}
      <Card className="border-amber-500/35 bg-gradient-to-br from-amber-50/70 via-card to-card dark:from-amber-950/30">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <Badge
              variant="outline"
              className="border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 font-mono text-xs"
            >
              {drill.phoneme}
            </Badge>
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              +{drill.xp} XP
            </span>
          </div>
          <CardTitle className="text-xl mt-1">{drill.titleSq}</CardTitle>
          <CardDescription>{drill.subtitleSq}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-amber-500/30 bg-background/80 p-3.5 text-xs sm:text-sm space-y-1">
            <p className="font-bold text-amber-800 dark:text-amber-300">
              Si ta thuash saktë (këshillë për shqipfolësit):
            </p>
            <p className="leading-relaxed">{drill.albanianTipSq}</p>
          </div>
        </CardContent>
      </Card>

      {/* Section 1: Practice Words */}
      <Card className="border-border/70">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">1. Fjalët shembull</CardTitle>
          <CardDescription className="text-xs">
            Prek secilën fjalë për të dëgjuar shqiptimin me ritëm të qartë.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2.5">
          {drill.words.map((item) => (
            <button
              key={item.word}
              type="button"
              onClick={() => speakEnglish(item.word, { accent, rate: 0.85 })}
              className="flex flex-col items-start rounded-xl border border-border/70 bg-background/60 p-3 text-left transition-colors hover:border-amber-500/50"
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span className="font-bold text-sm">{item.word}</span>
                <Volume2 className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              </div>
              <span className="font-mono text-[11px] text-muted-foreground">
                {accent === "US" ? item.ipaUs : item.ipaUk}
              </span>
              <span className="text-xs text-muted-foreground mt-0.5">
                {item.meaningSq}
              </span>
            </button>
          ))}
        </CardContent>
      </Card>

      {/* Section 2: Minimal Pairs Ear Test */}
      <Card className="border-border/70">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            2. Testi i veshit (Çiftet minimale)
          </CardTitle>
          <CardDescription className="text-xs">
            Dëgjo fjalën dhe zgjidh cilën prej dy fjalëve të ngjashme dëgjove.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {drill.minimalPairs.map((pair, idx) => {
            const target = getPairTarget(pair.id, idx);
            const picked = pairAnswers[pair.id];
            const isCorrect = picked === target;

            return (
              <div
                key={pair.id}
                className="rounded-xl border border-border/70 bg-background/50 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-muted-foreground">
                    Çifti {idx + 1}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handlePlayPairTarget(pair.id, idx, pair.wordA, pair.wordB)
                    }
                    className="text-xs font-semibold"
                  >
                    <Volume2 className="mr-1.5 h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                    Luaj fjalën
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(["A", "B"] as const).map((side) => {
                    const word = side === "A" ? pair.wordA : pair.wordB;
                    const ipa = side === "A" ? pair.ipaA : pair.ipaB;
                    const meaning =
                      side === "A" ? pair.meaningASq : pair.meaningBSq;
                    const isPicked = picked === side;
                    const showCorrect = picked && target === side;
                    const showWrong = isPicked && picked !== target;

                    return (
                      <button
                        key={side}
                        type="button"
                        disabled={Boolean(picked)}
                        onClick={() =>
                          setPairAnswers((prev) => ({
                            ...prev,
                            [pair.id]: side,
                          }))
                        }
                        className={cn(
                          "rounded-xl border p-2.5 text-left transition-colors",
                          !picked && "border-border hover:border-amber-500/60",
                          showCorrect &&
                            "border-emerald-500 bg-emerald-500/15 text-emerald-900 dark:text-emerald-200",
                          showWrong &&
                            "border-rose-500 bg-rose-500/15 text-rose-900 dark:text-rose-200"
                        )}
                      >
                        <div className="font-bold text-sm">{word}</div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {ipa}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {meaning}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {picked && (
                  <p
                    className={cn(
                      "text-xs font-semibold flex items-center gap-1.5",
                      isCorrect
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-rose-700 dark:text-rose-400"
                    )}
                  >
                    {isCorrect ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Saktë! Fjala ishte &quot;
                        {target === "A" ? pair.wordA : pair.wordB}&quot;.
                      </>
                    ) : (
                      <>
                        <XCircle className="h-3.5 w-3.5" />
                        U luajt fjala &quot;
                        {target === "A" ? pair.wordA : pair.wordB}&quot;.
                      </>
                    )}
                  </p>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Section 3: Spoken Sentences */}
      <Card className="border-border/70">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">3. Provo ta thuash me zë</CardTitle>
          <CardDescription className="text-xs">
            Dëgjo fjalinë e plotë, pastaj thuaje me zë të lartë.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {drill.sentences.map((sent) => {
            const state = spokenResults[sent.textEn];
            const isListening = listeningTarget === sent.textEn;

            return (
              <div
                key={sent.textEn}
                className={cn(
                  "rounded-xl border p-3.5 space-y-2.5",
                  state?.confirmed
                    ? "border-emerald-500/40 bg-emerald-50/50 dark:bg-emerald-950/20"
                    : "border-border/70 bg-background/50"
                )}
              >
                <div>
                  <p className="font-semibold text-sm sm:text-base">
                    {sent.textEn}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {sent.translationSq}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      speakEnglish(sent.textEn, { accent, rate: 0.85 })
                    }
                  >
                    <Volume2 className="mr-1.5 h-3.5 w-3.5" />
                    Dëgjo
                  </Button>

                  {sttSupported && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isListening}
                      onClick={() => handleMicPractice(sent.textEn)}
                      className="bg-amber-600 text-white hover:bg-amber-500 dark:bg-amber-500 dark:text-zinc-950 font-semibold"
                    >
                      <Mic className="mr-1.5 h-3.5 w-3.5" />
                      {isListening ? "Po dëgjoj..." : "Fol me mikrofon"}
                    </Button>
                  )}

                  {!state?.confirmed && (
                    <Button
                      type="button"
                      size="sm"
                      variant={sttSupported ? "ghost" : "default"}
                      onClick={() =>
                        setSpokenResults((prev) => ({
                          ...prev,
                          [sent.textEn]: { confirmed: true },
                        }))
                      }
                      className={cn(
                        !sttSupported &&
                          "bg-amber-600 text-white hover:bg-amber-500 dark:bg-amber-500 dark:text-zinc-950 font-semibold"
                      )}
                    >
                      <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                      E shqiptova qartë ✓
                    </Button>
                  )}
                </div>

                {state?.text && (
                  <p className="text-xs font-medium text-muted-foreground">
                    U dëgjua: &quot;{state.text}&quot; • Përputhja:{" "}
                    <span className="font-bold text-foreground">
                      {state.score}%
                    </span>
                  </p>
                )}
                {state?.error && (
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    {state.error} Mund ta shënosh me &quot;E shqiptova qartë ✓&quot;.
                  </p>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {!completedResult ? (
        <Button
          type="button"
          size="lg"
          disabled={!readyToFinish || isSubmitting}
          onClick={handleFinish}
          className="w-full h-12 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 font-bold text-base"
        >
          {isSubmitting
            ? "Duke ruajtur..."
            : `Përfundo stërvitjen (+${drill.xp} XP)`}
        </Button>
      ) : (
        <Card className="border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40">
          <CardContent className="p-5 text-center space-y-3">
            <Sparkles className="mx-auto h-8 w-8 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-xl font-extrabold">
              Shqiptimi u përfundua! +{completedResult.xpEarned} XP
            </h3>
            <p className="text-sm text-muted-foreground">
              Saktësia te çiftet minimale: {completedResult.scorePercent}%{" "}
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
