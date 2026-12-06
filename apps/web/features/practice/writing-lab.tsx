"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  PenLine,
  Sparkles,
  Volume2,
} from "lucide-react";
import type { WritingPromptData } from "@aleng/content";
import {
  evaluateWritingSubmission,
  type WritingEvalResult,
} from "@aleng/core";
import {
  recordGuestPracticeCompletion,
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import { speakEnglish } from "@/lib/speech/tts";
import { submitWritingAction } from "@/features/practice/actions";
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
import { cn } from "@/lib/utils";

interface WritingLabProps {
  prompt: WritingPromptData;
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
}

export function WritingLab({
  prompt,
  isAuthenticated,
  initialAccent,
}: WritingLabProps) {
  const guest = useGuestState();
  const [accentOverride, setAccentOverride] = useState<AccentPref | null>(
    initialAccent ?? null
  );
  const accent: AccentPref = accentOverride ?? guest.accentPref;

  const [text, setText] = useState("");
  const [evaluation, setEvaluation] = useState<WritingEvalResult | null>(null);
  const [showModel, setShowModel] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isTutorLoading, setIsTutorLoading] = useState(false);
  const [tutorFeedback, setTutorFeedback] = useState<AiTutorFeedback | null>(null);
  const [tutorError, setTutorError] = useState<string | null>(null);
  const [completedResult, setCompletedResult] = useState<{
    xpEarned: number;
    scorePercent: number;
    savedToCloud: boolean;
  } | null>(null);

  const keywordStrings = prompt.requiredKeywords.map((k) => k.word);
  const liveStats = evaluateWritingSubmission({
    text,
    minWords: prompt.minWords,
    requiredKeywords: keywordStrings,
  });

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) {
      saveGuestPrefs({ accentPref: next });
    }
  };

  const handleEvaluate = () => {
    const res = evaluateWritingSubmission({
      text,
      minWords: prompt.minWords,
      requiredKeywords: keywordStrings,
    });
    setEvaluation(res);
  };

  const handleAskTutor = async () => {
    if (!text.trim() || isTutorLoading) return;
    setIsTutorLoading(true);
    setTutorError(null);
    const res = await requestAiTutorFeedback({
      mode: "writing",
      cefr: prompt.cefr,
      promptSq: prompt.instructionsSq,
      userText: text,
    });
    setIsTutorLoading(false);
    if ("error" in res) {
      setTutorError(res.error);
      return;
    }
    setTutorFeedback(res);
  };

  const handleSave = async () => {
    if (!evaluation || isSaving || completedResult) return;
    setIsSaving(true);
    try {
      const scorePercent = Math.round(evaluation.score * 100);
      if (isAuthenticated) {
        const res = await submitWritingAction({
          promptId: prompt.id,
          text,
          score: evaluation.score,
          feedback: evaluation,
          xp: prompt.xp,
        });
        setCompletedResult({
          xpEarned: res.xpEarned,
          scorePercent,
          savedToCloud: res.savedToCloud,
        });
      } else {
        const res = recordGuestPracticeCompletion({
          id: prompt.id,
          kind: "writing",
          score: evaluation.score,
          xp: prompt.xp,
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
          className="rounded-lg border border-border/80 bg-card px-2.5 py-1 text-xs font-bold hover:border-emerald-500/50"
        >
          {accent === "US" ? "EN · US" : "EN · UK"}
        </button>
      </div>

      {/* Prompt Card */}
      <Card className="border-emerald-500/30 bg-gradient-to-br from-emerald-50/70 via-card to-card dark:from-emerald-950/30">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="secondary" className="text-xs font-bold">
              {prompt.cefr} • Shkrim
            </Badge>
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              +{prompt.xp} XP
            </span>
          </div>
          <CardTitle className="text-xl mt-1 flex items-center gap-2">
            <PenLine className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            {prompt.titleSq}
          </CardTitle>
          <CardDescription className="text-sm text-foreground/85 leading-relaxed">
            {prompt.instructionsSq}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3 pt-0">
          <div className="flex flex-wrap gap-1.5">
            {prompt.requiredKeywords.map((kw) => {
              const matched = liveStats.matchedKeywords.includes(kw.word);
              return (
                <span
                  key={kw.word}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
                    matched
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                      : "border-border bg-background text-muted-foreground"
                  )}
                >
                  {matched && <CheckCircle2 className="h-3 w-3" />}
                  {kw.word} — {kw.labelSq}
                </span>
              );
            })}
          </div>

          <ul className="space-y-1 text-xs text-muted-foreground list-disc pl-4">
            {prompt.checklistSq.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Editor */}
      <Card className="border-border/70">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-muted-foreground">
              Teksti yt në anglisht
            </span>
            <span
              className={cn(
                "font-bold",
                liveStats.wordCount >= prompt.minWords
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-muted-foreground"
              )}
            >
              {liveStats.wordCount} / {prompt.minWords} fjalë
            </span>
          </div>

          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (evaluation) setEvaluation(null);
            }}
            rows={5}
            placeholder="Shkruaj fjalitë e tua në anglisht këtu..."
            className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={text.trim().length === 0}
              onClick={handleEvaluate}
              className="bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 font-semibold"
            >
              Kontrollo shkrimin
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={text.trim().length === 0 || isTutorLoading}
              onClick={handleAskTutor}
              className="border-indigo-500/40 text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/30 font-semibold"
            >
              <Bot className="mr-1.5 h-4 w-4" />
              {isTutorLoading ? "Duke analizuar..." : "AI Tutor"}
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => setShowModel((s) => !s)}
            >
              {showModel ? (
                <>
                  <EyeOff className="mr-1.5 h-4 w-4" />
                  Fshih shembullin
                </>
              ) : (
                <>
                  <Eye className="mr-1.5 h-4 w-4" />
                  Shiko modelin shembull
                </>
              )}
            </Button>
          </div>

          {showModel && (
            <div className="rounded-xl border border-border/70 bg-muted/40 p-3.5 space-y-1.5 text-xs sm:text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">Shembull i saktë:</span>
                <button
                  type="button"
                  onClick={() =>
                    speakEnglish(prompt.modelAnswerEn, { accent, rate: 0.9 })
                  }
                  className="rounded-lg border border-border bg-background p-1 text-emerald-700 dark:text-emerald-400"
                  aria-label="Dëgjo shembullin"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
              <p className="font-medium">{prompt.modelAnswerEn}</p>
              <p className="text-muted-foreground">{prompt.modelAnswerSq}</p>
            </div>
          )}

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

      {/* Evaluation Feedback */}
      {evaluation && (
        <Card className="border-emerald-500/40 bg-card">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Vlerësimi i tekstit</CardTitle>
              <span className="rounded-full bg-emerald-500/15 px-3 py-0.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                {Math.round(evaluation.score * 100)}%
              </span>
            </div>
            <CardDescription className="text-sm text-foreground/90">
              {evaluation.summarySq}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3 text-xs sm:text-sm">
            {evaluation.issues.length > 0 && (
              <div className="space-y-2">
                <p className="font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4" />
                  Korrigjime gramatikore për shqipfolësit:
                </p>
                {evaluation.issues.map((issue, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/25 p-3 space-y-1 text-xs"
                  >
                    <p className="font-mono font-bold text-rose-700 dark:text-rose-300">
                      &quot;{issue.match}&quot;
                    </p>
                    <p>{issue.suggestionSq}</p>
                  </div>
                ))}
              </div>
            )}

            {evaluation.strengthsSq.length > 0 && (
              <div className="space-y-1">
                {evaluation.strengthsSq.map((str, idx) => (
                  <p
                    key={idx}
                    className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 font-medium"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    {str}
                  </p>
                ))}
              </div>
            )}

            {!completedResult && (
              <Button
                type="button"
                size="lg"
                disabled={isSaving || evaluation.wordCount === 0}
                onClick={handleSave}
                className="w-full h-11 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 font-bold"
              >
                {isSaving ? "Duke ruajtur..." : `Ruaj & Fito +${prompt.xp} XP`}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {completedResult && (
        <Card className="border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40">
          <CardContent className="p-5 text-center space-y-3">
            <Sparkles className="mx-auto h-8 w-8 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-xl font-extrabold">
              Shkrimi u ruajt! +{completedResult.xpEarned} XP
            </h3>
            <p className="text-sm text-muted-foreground">
              Rezultati: {completedResult.scorePercent}%{" "}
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
