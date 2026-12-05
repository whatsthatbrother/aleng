"use client";

import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import type { Exercise } from "@aleng/content";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type MatchPairsType = Extract<Exercise, { kind: "match_pairs" }>;

interface MatchPairsExerciseProps {
  exercise: MatchPairsType;
  disabled: boolean;
  onChange: (mapping: Record<string, string>) => void;
}

const PAIR_COLORS = [
  "border-emerald-500 bg-emerald-500/15 text-emerald-900 dark:text-emerald-200",
  "border-sky-500 bg-sky-500/15 text-sky-900 dark:text-sky-200",
  "border-amber-500 bg-amber-500/15 text-amber-900 dark:text-amber-200",
  "border-purple-500 bg-purple-500/15 text-purple-900 dark:text-purple-200",
  "border-pink-500 bg-pink-500/15 text-pink-900 dark:text-pink-200",
];

function seededOrder(seed: string, length: number): number[] {
  const indices = Array.from({ length }, (_, i) => i);
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  for (let i = indices.length - 1; i > 0; i--) {
    hash = (hash * 1664525 + 1013904223) >>> 0;
    const j = hash % (i + 1);
    const tmp = indices[i]!;
    indices[i] = indices[j]!;
    indices[j] = tmp;
  }
  // Ensure it's not identical to identity order when possible
  if (
    length > 1 &&
    indices.every((val, idx) => val === idx)
  ) {
    const first = indices[0]!;
    indices[0] = indices[1]!;
    indices[1] = first;
  }
  return indices;
}

export function MatchPairsExercise({
  exercise,
  disabled,
  onChange,
}: MatchPairsExerciseProps) {
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});

  const shuffledRight = useMemo(() => {
    const order = seededOrder(exercise.id, exercise.pairs.length);
    return order.map((idx) => exercise.pairs[idx]!);
  }, [exercise.id, exercise.pairs]);

  const leftIndexById = useMemo(
    () =>
      Object.fromEntries(exercise.pairs.map((p, idx) => [p.id, idx])) as Record<
        string,
        number
      >,
    [exercise.pairs]
  );

  const updateMapping = (next: Record<string, string>) => {
    setMapping(next);
    onChange(next);
  };

  const handleLeftTap = (pairId: string) => {
    if (disabled) return;
    if (mapping[pairId]) {
      const next = { ...mapping };
      delete next[pairId];
      updateMapping(next);
      setSelectedLeftId(pairId);
      return;
    }
    setSelectedLeftId((prev) => (prev === pairId ? null : pairId));
  };

  const handleRightTap = (sqText: string) => {
    if (disabled) return;
    const existingOwner = Object.entries(mapping).find(
      ([, v]) => v === sqText
    )?.[0];

    if (!selectedLeftId) {
      if (existingOwner) {
        const next = { ...mapping };
        delete next[existingOwner];
        updateMapping(next);
      }
      return;
    }

    const next = { ...mapping };
    if (existingOwner) {
      delete next[existingOwner];
    }
    next[selectedLeftId] = sqText;
    updateMapping(next);

    // Auto-advance selection to next unpaired left item for smooth UX
    const nextUnpaired = exercise.pairs.find(
      (p) => p.id !== selectedLeftId && !next[p.id]
    );
    setSelectedLeftId(nextUnpaired ? nextUnpaired.id : null);
  };

  const resetAll = () => {
    if (disabled) return;
    setSelectedLeftId(null);
    updateMapping({});
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg sm:text-xl font-bold leading-snug">
            {exercise.promptSq}
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Zgjidh një fjalë majtas, pastaj kuptimin e saj djathtas.
          </p>
        </div>

        {Object.keys(mapping).length > 0 && !disabled && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetAll}
            className="shrink-0 text-xs text-muted-foreground"
          >
            <RotateCcw className="mr-1 h-3.5 w-3.5" />
            Pastro
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {/* Left column (English) */}
        <div className="space-y-2.5">
          {exercise.pairs.map((pair, idx) => {
            const isSelected = selectedLeftId === pair.id;
            const isPaired = Boolean(mapping[pair.id]);
            const colorClass = PAIR_COLORS[idx % PAIR_COLORS.length]!;

            return (
              <button
                key={pair.id}
                type="button"
                disabled={disabled}
                onClick={() => handleLeftTap(pair.id)}
                className={cn(
                  "w-full min-h-[52px] rounded-xl border-2 px-3 py-2.5 text-sm font-semibold text-left transition-all",
                  isSelected &&
                    "border-emerald-400 bg-emerald-500/20 ring-2 ring-emerald-500/30",
                  !isSelected && isPaired && colorClass,
                  !isSelected &&
                    !isPaired &&
                    "border-border/70 bg-card/70 hover:border-border"
                )}
              >
                <span className="mr-1.5 text-[11px] opacity-70">{idx + 1}.</span>
                {pair.en}
              </button>
            );
          })}
        </div>

        {/* Right column (Albanian) */}
        <div className="space-y-2.5">
          {shuffledRight.map((pair) => {
            const ownerEntry = Object.entries(mapping).find(
              ([, v]) => v === pair.sq
            );
            const ownerIdx = ownerEntry
              ? (leftIndexById[ownerEntry[0]] ?? 0)
              : -1;
            const colorClass =
              ownerIdx >= 0 ? PAIR_COLORS[ownerIdx % PAIR_COLORS.length]! : "";

            return (
              <button
                key={pair.id}
                type="button"
                disabled={disabled}
                onClick={() => handleRightTap(pair.sq)}
                className={cn(
                  "w-full min-h-[52px] rounded-xl border-2 px-3 py-2.5 text-sm font-semibold text-left transition-all",
                  ownerIdx >= 0
                    ? colorClass
                    : "border-border/70 bg-card/70 hover:border-border"
                )}
              >
                {ownerIdx >= 0 && (
                  <span className="mr-1.5 text-[11px] font-bold">
                    {ownerIdx + 1}.
                  </span>
                )}
                {pair.sq}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
