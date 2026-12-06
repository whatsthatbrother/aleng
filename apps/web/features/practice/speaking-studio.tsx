"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  Lightbulb,
  MessageSquare,
  Mic,
  Send,
  Sparkles,
  Volume2,
} from "lucide-react";
import type { SpeakingScenarioData } from "@aleng/content";
import { evaluateWritingSubmission } from "@aleng/core";
import {
  recordGuestPracticeCompletion,
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import {
  isSpeechRecognitionSupported,
  listenOnceEnglish,
} from "@/lib/speech/stt";
import { speakEnglish } from "@/lib/speech/tts";
import { completeSpeakingScenarioAction } from "@/features/practice/actions";
import {
  AiTutorPanel,
  requestAiTutorFeedback,
  type AiTutorFeedback,
} from "@/features/practice/ai-tutor-panel";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface SpeakingStudioProps {
  scenario: SpeakingScenarioData;
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
}

interface CompletedTurn {
  turnId: string;
  aiTextEn: string;
  aiTranslationSq: string;
  userReply: string;
  feedbackSq: string;
  tipSq?: string;
}

export function SpeakingStudio({
  scenario,
  isAuthenticated,
  initialAccent,
}: SpeakingStudioProps) {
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

  const [turnIndex, setTurnIndex] = useState(0);
  const [history, setHistory] = useState<CompletedTurn[]>([]);
  const [replyText, setReplyText] = useState("");
  const [showTranslations, setShowTranslations] = useState(true);
  const [showHint, setShowHint] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isTutorLoading, setIsTutorLoading] = useState(false);
  const [tutorFeedback, setTutorFeedback] = useState<AiTutorFeedback | null>(null);
  const [tutorError, setTutorError] = useState<string | null>(null);
  const [completedResult, setCompletedResult] = useState<{
    xpEarned: number;
    scorePercent: number;
    savedToCloud: boolean;
  } | null>(null);

  const isFinishedTurns = turnIndex >= scenario.turns.length;
  const currentTurn = scenario.turns[turnIndex];

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) {
      saveGuestPrefs({ accentPref: next });
    }
  };

  const handleVoiceReply = async () => {
    setMicError(null);
    setIsListening(true);
    const res = await listenOnceEnglish(accent);
    setIsListening(false);
    if ("error" in res) {
      setMicError(res.error);
      return;
    }
    setReplyText(res.transcript);
  };

  const handleSendReply = async () => {
    if (!currentTurn || !replyText.trim() || isSaving) return;

    const evalRes = evaluateWritingSubmission({
      text: replyText,
      minWords: 2,
      requiredKeywords: currentTurn.acceptedKeywords,
    });
    const matchedAnyKeyword = evalRes.matchedKeywords.length > 0;
    const tipSq = evalRes.issues[0]?.suggestionSq;
    const feedbackSq = matchedAnyKeyword
      ? "Përgjigje e qartë dhe e natyrale!"
      : `E kuptueshme! Një mënyrë tipike është edhe: "${currentTurn.sampleReplyEn}".`;

    const nextEntry: CompletedTurn = {
      turnId: currentTurn.id,
      aiTextEn: currentTurn.aiTextEn,
      aiTranslationSq: currentTurn.aiTranslationSq,
      userReply: replyText.trim(),
      feedbackSq,
      tipSq,
    };

    const nextHistory = [...history, nextEntry];
    setHistory(nextHistory);
    setReplyText("");
    setShowHint(false);
    setMicError(null);

    const nextIdx = turnIndex + 1;
    setTurnIndex(nextIdx);

    if (nextIdx >= scenario.turns.length) {
      const hitCount = nextHistory.filter(
        (h) => !h.tipSq && h.feedbackSq.startsWith("Përgjigje e qartë")
      ).length;
      const score = Number(
        Math.max(0.6, hitCount / Math.max(1, nextHistory.length)).toFixed(2)
      );
      const scorePercent = Math.round(score * 100);

      setIsSaving(true);
      try {
        if (isAuthenticated) {
          const res = await completeSpeakingScenarioAction({
            scenarioId: scenario.id,
            transcript: nextHistory,
            feedback: { goalsCount: scenario.goalsSq.length },
            durationSeconds: nextHistory.length * 25,
            xp: scenario.xp,
            score,
          });
          setCompletedResult({
            xpEarned: res.xpEarned,
            scorePercent,
            savedToCloud: res.savedToCloud,
          });
        } else {
          const res = recordGuestPracticeCompletion({
            id: scenario.id,
            kind: "speaking",
            score,
            xp: scenario.xp,
          });
          setCompletedResult({
            xpEarned: res.xpEarned,
            scorePercent,
            savedToCloud: false,
          });
        }
      } finally {
        setIsSaving(false);
      }
    }
  };

  const handleAnalyzeSpeaking = async () => {
    const joinedReplies = history.map((h) => h.userReply).join(" ");
    if (!joinedReplies.trim() || isTutorLoading) return;
    setIsTutorLoading(true);
    setTutorError(null);
    const res = await requestAiTutorFeedback({
      mode: "speaking",
      cefr: scenario.cefr,
      promptSq: `${scenario.titleSq}: ${scenario.settingSq}`,
      userText: joinedReplies,
      contextEn: scenario.targetPhrases.join(" | "),
    });
    setIsTutorLoading(false);
    if ("error" in res) {
      setTutorError(res.error);
      return;
    }
    setTutorFeedback(res);
  };

  return (
    <div className="space-y-4">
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
            onClick={() => setShowTranslations((s) => !s)}
            className="rounded-lg border border-border/80 bg-card px-2.5 py-1 text-xs font-semibold hover:border-emerald-500/50"
          >
            {showTranslations ? "Fshih shqipen" : "Shfaq shqipen"}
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

      {/* Scenario Header Card */}
      <Card className="border-emerald-500/30 bg-gradient-to-br from-emerald-50/70 via-card to-card dark:from-emerald-950/30">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="secondary" className="text-xs font-bold">
              {scenario.cefr} • Bisedë Roleplay
            </Badge>
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              +{scenario.xp} XP
            </span>
          </div>
          <CardTitle className="text-xl mt-1 flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            {scenario.titleSq}
          </CardTitle>
          <CardDescription>
            {scenario.aiPersonaName} ({scenario.aiPersonaRoleSq}) —{" "}
            {scenario.settingSq}
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Conversation History */}
      <div className="space-y-3">
        {history.map((item) => (
          <div key={item.turnId} className="space-y-2">
            <div className="rounded-2xl border border-border/70 bg-card p-3.5 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-muted-foreground">
                  {scenario.aiPersonaName}
                </span>
                <button
                  type="button"
                  onClick={() => speakEnglish(item.aiTextEn, { accent })}
                  className="rounded-lg border border-border/70 p-1 text-emerald-700 dark:text-emerald-400"
                  aria-label="Dëgjo"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="text-sm font-medium">{item.aiTextEn}</p>
              {showTranslations && (
                <p className="text-xs text-muted-foreground">
                  {item.aiTranslationSq}
                </p>
              )}
            </div>

            <div className="ml-6 rounded-2xl border border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-950/25 p-3.5 space-y-1">
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                Ti
              </span>
              <p className="text-sm font-semibold">{item.userReply}</p>
              <p className="text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                {item.feedbackSq}
              </p>
              {item.tipSq && (
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  Këshillë: {item.tipSq}
                </p>
              )}
            </div>
          </div>
        ))}

        {/* Current Active Partner Turn */}
        {!isFinishedTurns && currentTurn && (
          <div className="space-y-3">
            <div className="rounded-2xl border-2 border-emerald-500/50 bg-card p-4 space-y-1.5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  {scenario.aiPersonaName} • Hapi {turnIndex + 1}/
                  {scenario.turns.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    speakEnglish(currentTurn.aiTextEn, { accent, rate: 0.95 })
                  }
                  className="rounded-lg border border-border/70 p-1.5 text-emerald-700 dark:text-emerald-400"
                  aria-label="Dëgjo partnerin"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
              <p className="text-base font-semibold leading-snug">
                {currentTurn.aiTextEn}
              </p>
              {showTranslations && (
                <p className="text-xs text-muted-foreground">
                  {currentTurn.aiTranslationSq}
                </p>
              )}
            </div>

            <Card className="border-border/70">
              <CardContent className="p-4 space-y-3">
                <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
                  Detyra jote: {currentTurn.goalSq}
                </p>

                <div className="flex gap-2">
                  <Input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleSendReply();
                      }
                    }}
                    placeholder="Shkruaj përgjigjen tënde në anglisht..."
                  />
                  {sttSupported && (
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      disabled={isListening}
                      onClick={handleVoiceReply}
                      aria-label="Fol me mikrofon"
                    >
                      <Mic className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    type="button"
                    disabled={!replyText.trim()}
                    onClick={handleSendReply}
                    className="bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 font-semibold shrink-0"
                  >
                    <Send className="mr-1.5 h-4 w-4" />
                    Dërgo
                  </Button>
                </div>

                {micError && (
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    {micError}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowHint((h) => !h)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                    {showHint ? "Fshih ndihmën" : "Ndihmë (Frazë sugjeruese)"}
                  </button>
                </div>

                {showHint && (
                  <div className="rounded-xl border border-amber-500/35 bg-amber-50/70 dark:bg-amber-950/20 p-3 flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium">{currentTurn.hintEn}</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setReplyText(currentTurn.sampleReplyEn)}
                      className="text-xs shrink-0"
                    >
                      Plotëso shembullin
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* Completion Summary */}
      {completedResult && (
        <div className="space-y-4">
          <Card className="border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40">
            <CardContent className="p-5 text-center space-y-3">
              <Sparkles className="mx-auto h-8 w-8 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-xl font-extrabold">
                Biseda u përfundua! +{completedResult.xpEarned} XP
              </h3>
              <p className="text-sm text-muted-foreground">
                Komunikimi: {completedResult.scorePercent}%{" "}
                {completedResult.savedToCloud
                  ? "• Ruajtur në Supabase"
                  : "• Ruajtur lokalisht"}
              </p>

              <div className="grid gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isTutorLoading}
                  onClick={handleAnalyzeSpeaking}
                  className="w-full h-11 border-indigo-500/40 text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/30 font-semibold"
                >
                  <Bot className="mr-2 h-4 w-4" />
                  {isTutorLoading
                    ? "Duke analizuar bisedën..."
                    : "Analizo bisedën me AI Tutor"}
                </Button>

                <Link
                  href="/practice"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "w-full h-11 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 font-semibold"
                  )}
                >
                  Kthehu te Praktika
                </Link>
              </div>

              {tutorError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {tutorError}
                </p>
              )}
            </CardContent>
          </Card>

          {tutorFeedback && (
            <AiTutorPanel feedback={tutorFeedback} accent={accent} />
          )}
        </div>
      )}
    </div>
  );
}
