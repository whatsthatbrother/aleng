"use client";

import { useState } from "react";
import { Lightbulb, Volume2 } from "lucide-react";
import type { Exercise } from "@aleng/content";
import type { AccentPref } from "@/lib/progress/guest-store";
import { speakEnglish } from "@/lib/speech/tts";
import { Input } from "@/components/ui/input";

type TranslateType = Extract<
  Exercise,
  { kind: "translate_sq_en" | "translate_en_sq" }
>;

interface TranslateExerciseProps {
  exercise: TranslateType;
  accent: AccentPref;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onSubmit?: () => void;
}

export function TranslateExercise({
  exercise,
  accent,
  value,
  disabled,
  onChange,
  onSubmit,
}: TranslateExerciseProps) {
  const [showHint, setShowHint] = useState(false);

  const isSqToEn = exercise.kind === "translate_sq_en";
  const sourceText = isSqToEn ? exercise.promptSq : exercise.promptEn;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          {isSqToEn ? "Përkthe në anglisht" : "Përkthe në shqip"}
        </p>

        <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card/80 p-4">
          {!isSqToEn && (
            <button
              type="button"
              onClick={() => speakEnglish(sourceText, { accent, rate: 1 })}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
              aria-label="Dëgjo fjalinë"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          )}
          <h2 className="text-lg sm:text-xl font-bold leading-snug">
            {sourceText}
          </h2>
        </div>
      </div>

      <div className="space-y-2.5">
        <Input
          type="text"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && value.trim()) {
              e.preventDefault();
              onSubmit?.();
            }
          }}
          placeholder={
            isSqToEn
              ? "Shkruaj përkthimin në anglisht..."
              : "Shkruaj përkthimin në shqip..."
          }
          className="h-12 text-base"
          autoFocus
        />

        {exercise.hintSq && (
          <div>
            {!showHint ? (
              <button
                type="button"
                onClick={() => setShowHint(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 hover:text-amber-800 dark:text-amber-300/90 dark:hover:text-amber-300"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                Shiko ndihmën
              </button>
            ) : (
              <p className="text-xs text-amber-900 dark:text-amber-200/90 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-500/30 px-3 py-2">
                💡 {exercise.hintSq}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
