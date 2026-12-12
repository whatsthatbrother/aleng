"use client";

import { useEffect, useMemo } from "react";
import { Turtle, Volume2 } from "lucide-react";
import type { Exercise } from "@aleng/content";
import { shuffleChoiceOptions } from "@aleng/core";
import type { AccentPref } from "@/lib/progress/guest-store";
import { speakEnglish } from "@/lib/speech/tts";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ChoiceExercise = Extract<
  Exercise,
  { kind: "multiple_choice" | "listen_select" }
>;

interface MultipleChoiceExerciseProps {
  exercise: ChoiceExercise;
  accent: AccentPref;
  attempt?: number;
  selectedAnswer: string | number | null;
  disabled: boolean;
  isChecked: boolean;
  onSelect: (optionText: string, originalIndex: number) => void;
}

export function MultipleChoiceExercise({
  exercise,
  accent,
  attempt = 1,
  selectedAnswer,
  disabled,
  isChecked,
  onSelect,
}: MultipleChoiceExerciseProps) {
  const shuffledOptions = useMemo(
    () => shuffleChoiceOptions(exercise.options, `${exercise.id}:${attempt}`),
    [exercise.id, exercise.options, attempt]
  );

  useEffect(() => {
    if (exercise.kind === "listen_select") {
      const timer = setTimeout(() => {
        speakEnglish(exercise.audioTextEn, { accent, rate: 1 });
      }, 180);
      return () => clearTimeout(timer);
    }
  }, [exercise, accent]);

  useEffect(() => {
    if (disabled) return;
    const handleKey = (e: KeyboardEvent) => {
      const num = Number(e.key);
      if (num >= 1 && num <= shuffledOptions.length) {
        const picked = shuffledOptions[num - 1];
        if (picked) {
          onSelect(picked.text, picked.originalIndex);
        }
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [disabled, shuffledOptions, onSelect]);

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <h2 className="text-lg sm:text-xl font-bold leading-snug">
          {exercise.promptSq}
        </h2>
        {exercise.kind === "multiple_choice" && exercise.promptEn && (
          <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-card/80 p-3.5">
            <button
              type="button"
              onClick={() =>
                speakEnglish(exercise.promptEn!, { accent, rate: 1 })
              }
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
              aria-label="Dëgjo fjalinë"
            >
              <Volume2 className="h-4 w-4" />
            </button>
            <p className="text-sm sm:text-base font-medium">
              {exercise.promptEn}
            </p>
          </div>
        )}
      </div>

      {exercise.kind === "listen_select" && (
        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              speakEnglish(exercise.audioTextEn, { accent, rate: 1 })
            }
            className="flex-1 h-12 rounded-xl font-semibold gap-2 border border-emerald-500/30"
          >
            <Volume2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            Dëgjo ({accent})
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              speakEnglish(exercise.audioTextEn, { accent, rate: 0.7 })
            }
            className="h-12 px-4 rounded-xl font-semibold gap-1.5"
            title="Shpejtësi e ngadaltë"
          >
            <Turtle className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            0.7x
          </Button>
        </div>
      )}

      <div className="space-y-2.5">
        {shuffledOptions.map((option, displayIdx) => {
          const isSelected =
            typeof selectedAnswer === "number"
              ? selectedAnswer === option.originalIndex
              : typeof selectedAnswer === "string"
                ? selectedAnswer === option.text
                : false;
          const isCorrectOption = option.originalIndex === exercise.correctIndex;

          return (
            <button
              key={`${option.originalIndex}-${displayIdx}`}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(option.text, option.originalIndex)}
              className={cn(
                "w-full flex items-center gap-3 rounded-xl border-2 px-4 py-3.5 text-left text-sm sm:text-base font-medium transition-all",
                !isChecked &&
                  (isSelected
                    ? "border-emerald-500 bg-emerald-500/15 text-foreground"
                    : "border-border/70 bg-card/60 hover:border-border hover:bg-card"),
                isChecked &&
                  isCorrectOption &&
                  "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
                isChecked &&
                  isSelected &&
                  !isCorrectOption &&
                  "border-rose-500 bg-rose-500/15 text-rose-800 dark:text-rose-300",
                isChecked &&
                  !isSelected &&
                  !isCorrectOption &&
                  "border-border/50 opacity-60"
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold",
                  isSelected
                    ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                    : "border-border text-muted-foreground"
                )}
              >
                {displayIdx + 1}
              </span>
              <span className="flex-1">{option.text}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
