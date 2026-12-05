"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  BookText,
  CheckCircle2,
  Clock,
  Headphones,
  Library,
  Mic,
  Sparkles,
} from "lucide-react";
import type { DialogueData, PronDrillData, ReadingData } from "@aleng/content";
import { useGuestState } from "@/lib/progress/guest-store";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

type PracticeTab = "reading" | "listening" | "pronunciation";

const genreLabelSq: Record<ReadingData["genre"], string> = {
  story: "Tregim",
  article: "Artikull",
  email: "Email / Mesazh",
  dialogue_story: "Dialog",
};

interface PracticeHubProps {
  readings: ReadingData[];
  dialogues: DialogueData[];
  pronDrills: PronDrillData[];
  libraryCounts: {
    vocab: number;
    phrases: number;
    grammar: number;
    falseFriends: number;
  };
  isAuthenticated: boolean;
  serverCompletedPractice: Record<string, boolean>;
}

export function PracticeHub({
  readings,
  dialogues,
  pronDrills,
  libraryCounts,
  isAuthenticated,
  serverCompletedPractice,
}: PracticeHubProps) {
  const [tab, setTab] = useState<PracticeTab>("reading");
  const guest = useGuestState();

  const isCompleted = (id: string) =>
    isAuthenticated
      ? Boolean(serverCompletedPractice[id])
      : Boolean(guest.completedPractice[id]);

  const getScorePercent = (id: string): number | null => {
    if (isAuthenticated) return null;
    const entry = guest.completedPractice[id];
    return entry ? Math.round(entry.bestScore * 100) : null;
  };

  const readingDone = readings.filter((r) => isCompleted(r.id)).length;
  const dialogueDone = dialogues.filter((d) => isCompleted(d.id)).length;
  const pronDone = pronDrills.filter((p) => isCompleted(p.id)).length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Praktiko Aftësitë</h1>
        <p className="text-sm text-muted-foreground">
          Lexo tregime me fjalor interaktiv, dëgjo dialogje reale, stërvit
          shqiptimin dhe shfleto bibliotekën A1.
        </p>
      </div>

      {/* Summary Counts */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => setTab("reading")}
          className={cn(
            "rounded-xl border p-3 text-left transition-colors",
            tab === "reading"
              ? "border-emerald-500/60 bg-emerald-50/70 dark:bg-emerald-950/30"
              : "border-border/70 bg-card hover:bg-muted/40"
          )}
        >
          <BookText className="h-4 w-4 text-emerald-600 dark:text-emerald-400 mb-1" />
          <div className="text-base font-extrabold">
            {readingDone}/{readings.length}
          </div>
          <div className="text-[11px] font-medium text-muted-foreground">
            Lexim
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab("listening")}
          className={cn(
            "rounded-xl border p-3 text-left transition-colors",
            tab === "listening"
              ? "border-sky-500/60 bg-sky-50/70 dark:bg-sky-950/30"
              : "border-border/70 bg-card hover:bg-muted/40"
          )}
        >
          <Headphones className="h-4 w-4 text-sky-600 dark:text-sky-400 mb-1" />
          <div className="text-base font-extrabold">
            {dialogueDone}/{dialogues.length}
          </div>
          <div className="text-[11px] font-medium text-muted-foreground">
            Dëgjim
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab("pronunciation")}
          className={cn(
            "rounded-xl border p-3 text-left transition-colors",
            tab === "pronunciation"
              ? "border-amber-500/60 bg-amber-50/70 dark:bg-amber-950/30"
              : "border-border/70 bg-card hover:bg-muted/40"
          )}
        >
          <Mic className="h-4 w-4 text-amber-600 dark:text-amber-400 mb-1" />
          <div className="text-base font-extrabold">
            {pronDone}/{pronDrills.length}
          </div>
          <div className="text-[11px] font-medium text-muted-foreground">
            Shqiptim
          </div>
        </button>
      </div>

      {/* Reference Library Banner */}
      <Link href="/practice/library" className="block group">
        <Card className="border-emerald-500/35 bg-gradient-to-br from-emerald-50 via-card to-card dark:from-emerald-950/40 transition-shadow group-hover:shadow-md">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950">
                  <Library className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base">
                    Biblioteka &amp; Fjalori A1
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {libraryCounts.vocab} fjalë • {libraryCounts.phrases} fraza •{" "}
                    {libraryCounts.grammar} tema gramatike •{" "}
                    {libraryCounts.falseFriends} Miq të rremë
                  </CardDescription>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400 transition-transform group-hover:translate-x-0.5" />
            </div>
          </CardHeader>
        </Card>
      </Link>

      {/* Tabs Bar */}
      <div
        role="tablist"
        aria-label="Kategoritë e praktikës"
        className="grid grid-cols-3 gap-1.5 rounded-xl border border-border/70 bg-muted/40 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "reading"}
          onClick={() => setTab("reading")}
          className={cn(
            "rounded-lg px-2 py-2 text-xs font-bold transition-colors",
            tab === "reading"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Lexim ({readings.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "listening"}
          onClick={() => setTab("listening")}
          className={cn(
            "rounded-lg px-2 py-2 text-xs font-bold transition-colors",
            tab === "listening"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Dëgjim ({dialogues.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "pronunciation"}
          onClick={() => setTab("pronunciation")}
          className={cn(
            "rounded-lg px-2 py-2 text-xs font-bold transition-colors",
            tab === "pronunciation"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Shqiptim ({pronDrills.length})
        </button>
      </div>

      {/* Tab Content */}
      {tab === "reading" && (
        <div className="space-y-3">
          {readings.map((reading) => {
            const done = isCompleted(reading.id);
            const scorePct = getScorePercent(reading.id);
            return (
              <Link
                key={reading.id}
                href={`/practice/reading/${reading.id}`}
                className="block group"
              >
                <Card
                  className={cn(
                    "transition-all group-hover:border-emerald-500/50",
                    done &&
                      "border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/15"
                  )}
                >
                  <CardContent className="p-4 flex items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="secondary"
                          className="text-[10px] font-bold"
                        >
                          {reading.cefr} • {genreLabelSq[reading.genre]}
                        </Badge>
                        {done && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Përfunduar
                            {scorePct !== null ? ` (${scorePct}%)` : ""}
                          </span>
                        )}
                      </div>
                      <h2 className="font-bold text-base leading-snug">
                        {reading.titleSq}
                      </h2>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {reading.summarySq}
                      </p>
                      <div className="flex items-center gap-3 pt-1 text-[11px] font-medium text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {reading.estMinutes} min
                        </span>
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <Sparkles className="h-3.5 w-3.5" />+{reading.xp} XP
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <BookOpen className="h-3.5 w-3.5" />
                          {reading.glossary.length} fjalë kyçe
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 mt-1 text-muted-foreground group-hover:text-emerald-600" />
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {tab === "listening" && (
        <div className="space-y-3">
          {dialogues.map((dial) => {
            const done = isCompleted(dial.id);
            const scorePct = getScorePercent(dial.id);
            return (
              <Link
                key={dial.id}
                href={`/practice/listening/${dial.id}`}
                className="block group"
              >
                <Card
                  className={cn(
                    "transition-all group-hover:border-sky-500/50",
                    done &&
                      "border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/15"
                  )}
                >
                  <CardContent className="p-4 flex items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="secondary"
                          className="text-[10px] font-bold"
                        >
                          {dial.cefr} • Dialog real
                        </Badge>
                        {done && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Përfunduar
                            {scorePct !== null ? ` (${scorePct}%)` : ""}
                          </span>
                        )}
                      </div>
                      <h2 className="font-bold text-base leading-snug">
                        {dial.titleSq}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {dial.settingSq}
                      </p>
                      <div className="flex items-center gap-3 pt-1 text-[11px] font-medium text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {dial.estMinutes} min
                        </span>
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <Sparkles className="h-3.5 w-3.5" />+{dial.xp} XP
                        </span>
                        <span>{dial.transcript.length} replika</span>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 mt-1 text-muted-foreground group-hover:text-sky-600" />
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {tab === "pronunciation" && (
        <div className="space-y-3">
          {pronDrills.map((drill) => {
            const done = isCompleted(drill.id);
            const scorePct = getScorePercent(drill.id);
            return (
              <Link
                key={drill.id}
                href={`/practice/pronunciation/${drill.id}`}
                className="block group"
              >
                <Card
                  className={cn(
                    "transition-all group-hover:border-amber-500/50",
                    done &&
                      "border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/15"
                  )}
                >
                  <CardContent className="p-4 flex items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className="border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 font-mono text-[11px]"
                        >
                          {drill.phoneme}
                        </Badge>
                        {done && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Përfunduar
                            {scorePct !== null ? ` (${scorePct}%)` : ""}
                          </span>
                        )}
                      </div>
                      <h2 className="font-bold text-base leading-snug">
                        {drill.titleSq}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {drill.subtitleSq}
                      </p>
                      <div className="flex items-center gap-3 pt-1 text-[11px] font-medium text-muted-foreground">
                        <span>{drill.minimalPairs.length} çifte minimale</span>
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <Sparkles className="h-3.5 w-3.5" />+{drill.xp} XP
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 mt-1 text-muted-foreground group-hover:text-amber-600" />
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
