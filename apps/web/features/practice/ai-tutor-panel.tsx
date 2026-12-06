"use client";

import { Bot, CheckCircle2, Sparkles, Volume2 } from "lucide-react";
import type { AccentPref } from "@/lib/progress/guest-store";
import { getBasePath } from "@/lib/base-path";
import { speakEnglish } from "@/lib/speech/tts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface AiTutorFeedback {
  provider: "gemini" | "openai" | "local";
  praiseSq: string;
  correctedEn: string;
  naturalUpgradeEn: string;
  tipsSq: string[];
}

export async function requestAiTutorFeedback(input: {
  mode: "writing" | "speaking" | "explain_mistake";
  cefr: string;
  promptSq: string;
  userText: string;
  expectedEn?: string;
  contextEn?: string;
}): Promise<AiTutorFeedback | { error: string }> {
  try {
    const basePath = getBasePath();
    const res = await fetch(`${basePath}/api/ai/tutor`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = (await res.json()) as AiTutorFeedback & { error?: string };
    if (!res.ok || data.error) {
      return { error: data.error ?? "AI Tutor nuk mundi të përgjigjej tani." };
    }
    return data;
  } catch {
    return { error: "Lidhja me AI Tutor dështoi. Provo sërish." };
  }
}

export function AiTutorPanel({
  feedback,
  accent,
}: {
  feedback: AiTutorFeedback;
  accent: AccentPref;
}) {
  const providerLabel =
    feedback.provider === "gemini"
      ? "AI Tutor · Gemini"
      : feedback.provider === "openai"
        ? "AI Tutor · OpenAI"
        : "Analizë lokale (pa AI)";

  return (
    <Card className="border-indigo-500/40 bg-gradient-to-br from-indigo-50/60 via-card to-card dark:from-indigo-950/30">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-bold flex items-center gap-1.5 text-indigo-800 dark:text-indigo-300">
            <Bot className="h-4 w-4" />
            Vlerësimi i AI Tutor
          </CardTitle>
          <Badge variant="outline" className="text-[11px] font-semibold">
            <Sparkles className="mr-1 h-3 w-3 text-indigo-600 dark:text-indigo-400" />
            {providerLabel}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 text-xs sm:text-sm">
        <p className="font-medium text-foreground">{feedback.praiseSq}</p>

        <div className="rounded-xl border border-indigo-500/30 bg-background/70 p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
              Version i natyrshëm (EN)
            </span>
            <button
              type="button"
              onClick={() =>
                speakEnglish(feedback.naturalUpgradeEn, { accent, rate: 0.95 })
              }
              className="rounded-lg border border-border bg-background p-1 text-indigo-700 dark:text-indigo-400"
              aria-label="Dëgjo sugjerimin e AI Tutor"
            >
              <Volume2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="font-medium leading-relaxed">
            {feedback.naturalUpgradeEn}
          </p>
        </div>

        {feedback.tipsSq.length > 0 && (
          <div className="space-y-1.5">
            {feedback.tipsSq.map((tip, idx) => (
              <p
                key={idx}
                className="flex items-start gap-1.5 text-xs text-muted-foreground"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                <span>{tip}</span>
              </p>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
