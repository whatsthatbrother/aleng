"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import type { Exercise } from "@aleng/content";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type TokenExercise = Extract<
  Exercise,
  { kind: "word_bank" | "reorder_sentence" }
>;

interface TokenBuilderExerciseProps {
  exercise: TokenExercise;
  disabled: boolean;
  onChange: (tokens: string[]) => void;
}

export function TokenBuilderExercise({
  exercise,
  disabled,
  onChange,
}: TokenBuilderExerciseProps) {
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);

  const updateSelection = (next: number[]) => {
    setSelectedIndices(next);
    onChange(next.map((idx) => exercise.tokens[idx]!));
  };

  const addToken = (idx: number) => {
    if (disabled || selectedIndices.includes(idx)) return;
    updateSelection([...selectedIndices, idx]);
  };

  const removeAt = (pos: number) => {
    if (disabled) return;
    updateSelection(selectedIndices.filter((_, i) => i !== pos));
  };

  const reset = () => {
    if (disabled) return;
    updateSelection([]);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg sm:text-xl font-bold leading-snug">
          {exercise.promptSq}
        </h2>
        {selectedIndices.length > 0 && !disabled && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={reset}
            className="shrink-0 text-xs text-muted-foreground"
          >
            <RotateCcw className="mr-1 h-3.5 w-3.5" />
            Pastro
          </Button>
        )}
      </div>

      {/* Answer tray */}
      <div className="min-h-[84px] rounded-2xl border-2 border-dashed border-border/80 bg-card/50 p-3 flex flex-wrap items-start gap-2">
        {selectedIndices.length === 0 ? (
          <span className="m-auto text-xs text-muted-foreground">
            Prek fjalët më poshtë me radhë për të formuar fjalinë
          </span>
        ) : (
          selectedIndices.map((tokenIdx, pos) => (
            <button
              key={`${tokenIdx}-${pos}`}
              type="button"
              disabled={disabled}
              onClick={() => removeAt(pos)}
              className="rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-3.5 py-2 text-sm font-semibold text-emerald-800 dark:text-emerald-200 transition-transform active:scale-95"
            >
              {exercise.tokens[tokenIdx]}
            </button>
          ))
        )}
      </div>

      {/* Token bank */}
      <div className="flex flex-wrap gap-2 justify-center pt-1">
        {exercise.tokens.map((token, idx) => {
          const used = selectedIndices.includes(idx);
          return (
            <button
              key={`${token}-${idx}`}
              type="button"
              disabled={disabled || used}
              onClick={() => addToken(idx)}
              className={cn(
                "rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all",
                used
                  ? "border-border/40 bg-muted/40 text-transparent select-none"
                  : "border-border bg-card hover:border-emerald-500/50 hover:bg-card/80 active:scale-95"
              )}
            >
              {token}
            </button>
          );
        })}
      </div>
    </div>
  );
}
