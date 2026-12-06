"use client";

import { useMemo, useState } from "react";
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

function cleanTokenText(token: string): string {
  return token.replace(/[.!?]+$/g, "");
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildShuffledIndices(length: number, seedId: string): number[] {
  const order = Array.from({ length }, (_, idx) => idx);
  if (length < 2) return order;

  let s = hashSeed(seedId) || 1;
  for (let i = order.length - 1; i > 0; i -= 1) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = order[i]!;
    order[i] = order[j]!;
    order[j] = tmp;
  }

  const unchanged = order.every((v, idx) => v === idx);
  if (unchanged && order.length >= 2) {
    const tmp = order[0]!;
    order[0] = order[order.length - 1]!;
    order[order.length - 1] = tmp;
  }

  return order;
}

export function TokenBuilderExercise({
  exercise,
  disabled,
  onChange,
}: TokenBuilderExerciseProps) {
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);

  const cleanedTokens = useMemo(
    () => exercise.tokens.map(cleanTokenText),
    [exercise.tokens]
  );

  const bankOrder = useMemo(
    () => buildShuffledIndices(cleanedTokens.length, exercise.id),
    [cleanedTokens.length, exercise.id]
  );

  const updateSelection = (next: number[]) => {
    setSelectedIndices(next);
    onChange(next.map((idx) => cleanedTokens[idx]!));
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
              {cleanedTokens[tokenIdx]}
            </button>
          ))
        )}
      </div>

      {/* Shuffled Token bank (punctuation stripped so endings are never leaked) */}
      <div className="flex flex-wrap gap-2 justify-center pt-1">
        {bankOrder.map((origIdx) => {
          const token = cleanedTokens[origIdx]!;
          const used = selectedIndices.includes(origIdx);
          return (
            <button
              key={`${token}-${origIdx}`}
              type="button"
              disabled={disabled || used}
              onClick={() => addToken(origIdx)}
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
