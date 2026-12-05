"use client";

import type { Exercise } from "@aleng/content";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type FillBlankType = Extract<Exercise, { kind: "fill_blank" }>;

interface FillBlankExerciseProps {
  exercise: FillBlankType;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onSubmit?: () => void;
}

export function FillBlankExercise({
  exercise,
  value,
  disabled,
  onChange,
  onSubmit,
}: FillBlankExerciseProps) {
  const parts = exercise.sentenceWithBlank.split("___");
  const hasOptions = exercise.options && exercise.options.length > 0;

  return (
    <div className="space-y-5">
      <h2 className="text-lg sm:text-xl font-bold leading-snug">
        {exercise.promptSq}
      </h2>

      <div className="rounded-2xl border border-border/70 bg-card/80 p-5 text-lg sm:text-xl font-semibold leading-relaxed">
        <span>{parts[0]}</span>
        <span
          className={cn(
            "mx-1.5 inline-flex min-w-[76px] items-center justify-center rounded-lg border-b-2 px-3 py-0.5 text-center",
            value
              ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
              : "border-muted-foreground/60 bg-muted/50 text-muted-foreground"
          )}
        >
          {value || "___"}
        </span>
        <span>{parts.slice(1).join("___")}</span>
      </div>

      {hasOptions ? (
        <div className="grid grid-cols-2 gap-2.5">
          {exercise.options!.map((opt) => {
            const selected = value === opt;
            return (
              <button
                key={opt}
                type="button"
                disabled={disabled}
                onClick={() => onChange(opt)}
                className={cn(
                  "rounded-xl border-2 py-3.5 px-4 text-base font-semibold transition-all",
                  selected
                    ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                    : "border-border/70 bg-card/60 hover:bg-card"
                )}
              >
                {opt}
              </button>
            );
          })}
        </div>
      ) : (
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
          placeholder="Shkruaj fjalën që mungon..."
          className="h-12 text-base"
          autoFocus
        />
      )}
    </div>
  );
}
