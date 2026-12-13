"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  BookText,
  CheckCircle2,
  Clock,
  GraduationCap,
  Hash,
  Headphones,
  Library,
  MessageSquare,
  Mic,
  PenLine,
  Sparkles,
} from "lucide-react";
import type {
  DialogueData,
  PronDrillData,
  ReadingData,
  SpeakingScenarioData,
  WritingPromptData,
} from "@aleng/content";
import { useGuestState } from "@/lib/progress/guest-store";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

type PracticeTab =
  | "reading"
  | "listening"
  | "pronunciation"
  | "writing"
  | "speaking";
type CefrFilter = "all" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

const genreLabelSq: Record<ReadingData["genre"], string> = {
  story: "Tregim",
  article: "Artikull",
  email: "Email / Mesazh",
  dialogue_story: "Dialog",
};

const writingGenreLabelSq: Record<WritingPromptData["genre"], string> = {
  intro: "Prezantim",
  routine: "Rutinë",
  message: "Mesazh",
  email: "Email",
  essay: "Ese",
};

interface PracticeHubProps {
  readings: ReadingData[];
  dialogues: DialogueData[];
  pronDrills: PronDrillData[];
  writingPrompts: WritingPromptData[];
  speakingScenarios: SpeakingScenarioData[];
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
  writingPrompts,
  speakingScenarios,
  libraryCounts,
  isAuthenticated,
  serverCompletedPractice,
}: PracticeHubProps) {
  const [tab, setTab] = useState<PracticeTab>("reading");
  const [cefrFilter, setCefrFilter] = useState<CefrFilter>("all");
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

  const filteredReadings =
    cefrFilter === "all"
      ? readings
      : readings.filter((r) => r.cefr === cefrFilter);
  const filteredDialogues =
    cefrFilter === "all"
      ? dialogues
      : dialogues.filter((d) => d.cefr === cefrFilter);
  const filteredPronDrills =
    cefrFilter === "all"
      ? pronDrills
      : pronDrills.filter((p) => p.cefr === cefrFilter);
  const filteredWritingPrompts =
    cefrFilter === "all"
      ? writingPrompts
      : writingPrompts.filter((w) => w.cefr === cefrFilter);
  const filteredSpeakingScenarios =
    cefrFilter === "all"
      ? speakingScenarios
      : speakingScenarios.filter((s) => s.cefr === cefrFilter);

  const readingDone = filteredReadings.filter((r) => isCompleted(r.id)).length;
  const dialogueDone = filteredDialogues.filter((d) => isCompleted(d.id)).length;
  const pronDone = filteredPronDrills.filter((p) => isCompleted(p.id)).length;
  const writingDone = filteredWritingPrompts.filter((w) => isCompleted(w.id)).length;
  const speakingDone = filteredSpeakingScenarios.filter((s) =>
    isCompleted(s.id)
  ).length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Praktiko Aftësitë</h1>
        <p className="text-sm text-muted-foreground">
          Lexo, dëgjo, stërvit shqiptimin, shkruaj fjali, bisedo në roleplay
          dhe zbulo nivelin tënd CEFR.
        </p>
      </div>

      {/* Summary Counts Grid */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
        <button
          type="button"
          onClick={() => setTab("reading")}
          className={cn(
            "rounded-xl border p-2.5 text-left transition-colors",
            tab === "reading"
              ? "border-emerald-500/60 bg-emerald-50/70 dark:bg-emerald-950/30"
              : "border-border/70 bg-card hover:bg-muted/40"
          )}
        >
          <BookText className="h-4 w-4 text-emerald-600 dark:text-emerald-400 mb-1" />
          <div className="text-sm font-extrabold">
            {readingDone}/{filteredReadings.length}
          </div>
          <div className="text-[11px] font-medium text-muted-foreground">
            Lexim
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab("listening")}
          className={cn(
            "rounded-xl border p-2.5 text-left transition-colors",
            tab === "listening"
              ? "border-sky-500/60 bg-sky-50/70 dark:bg-sky-950/30"
              : "border-border/70 bg-card hover:bg-muted/40"
          )}
        >
          <Headphones className="h-4 w-4 text-sky-600 dark:text-sky-400 mb-1" />
          <div className="text-sm font-extrabold">
            {dialogueDone}/{filteredDialogues.length}
          </div>
          <div className="text-[11px] font-medium text-muted-foreground">
            Dëgjim
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab("pronunciation")}
          className={cn(
            "rounded-xl border p-2.5 text-left transition-colors",
            tab === "pronunciation"
              ? "border-amber-500/60 bg-amber-50/70 dark:bg-amber-950/30"
              : "border-border/70 bg-card hover:bg-muted/40"
          )}
        >
          <Mic className="h-4 w-4 text-amber-600 dark:text-amber-400 mb-1" />
          <div className="text-sm font-extrabold">
            {pronDone}/{filteredPronDrills.length}
          </div>
          <div className="text-[11px] font-medium text-muted-foreground">
            Shqiptim
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab("writing")}
          className={cn(
            "rounded-xl border p-2.5 text-left transition-colors",
            tab === "writing"
              ? "border-emerald-500/60 bg-emerald-50/70 dark:bg-emerald-950/30"
              : "border-border/70 bg-card hover:bg-muted/40"
          )}
        >
          <PenLine className="h-4 w-4 text-emerald-600 dark:text-emerald-400 mb-1" />
          <div className="text-sm font-extrabold">
            {writingDone}/{filteredWritingPrompts.length}
          </div>
          <div className="text-[11px] font-medium text-muted-foreground">
            Shkrim
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab("speaking")}
          className={cn(
            "rounded-xl border p-2.5 text-left transition-colors",
            tab === "speaking"
              ? "border-sky-500/60 bg-sky-50/70 dark:bg-sky-950/30"
              : "border-border/70 bg-card hover:bg-muted/40"
          )}
        >
          <MessageSquare className="h-4 w-4 text-sky-600 dark:text-sky-400 mb-1" />
          <div className="text-sm font-extrabold">
            {speakingDone}/{filteredSpeakingScenarios.length}
          </div>
          <div className="text-[11px] font-medium text-muted-foreground">
            Biseda
          </div>
        </button>
      </div>

      {/* Banners: Reference Library + Placement Test + Final Exams */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        <Link href="/practice/library" className="block group">
          <Card className="h-full border-emerald-500/35 bg-gradient-to-br from-emerald-50 via-card to-card dark:from-emerald-950/40 transition-shadow group-hover:shadow-md">
            <CardHeader className="p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950">
                    <Library className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <CardTitle className="text-sm">
                      Biblioteka &amp; Fjalori (A1–C2)
                    </CardTitle>
                    <CardDescription className="text-[11px] truncate">
                      {libraryCounts.vocab} fjalë • {libraryCounts.phrases} fraza
                      • {libraryCounts.falseFriends} Miq të rremë
                    </CardDescription>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              </div>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/placement" className="block group">
          <Card className="h-full border-amber-500/35 bg-gradient-to-br from-amber-50 via-card to-card dark:from-amber-950/40 transition-shadow group-hover:shadow-md">
            <CardHeader className="p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white dark:bg-amber-500 dark:text-zinc-950">
                    <Award className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <CardTitle className="text-sm">
                      Testi i Nivelit (A1 → C2)
                    </CardTitle>
                    <CardDescription className="text-[11px] truncate">
                      18 pyetje diagnostikuese • +45 XP
                    </CardDescription>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
              </div>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/exams" className="block group">
          <Card className="h-full border-indigo-500/35 bg-gradient-to-br from-indigo-50 via-card to-card dark:from-indigo-950/40 transition-shadow group-hover:shadow-md">
            <CardHeader className="p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white dark:bg-indigo-500 dark:text-zinc-950">
                    <GraduationCap className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <CardTitle className="text-sm">
                      Provimet Finale (A1–C2)
                    </CardTitle>
                    <CardDescription className="text-[11px] truncate">
                      6 provime me 5 aftësi &amp; certifikatë
                    </CardDescription>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-indigo-700 dark:text-indigo-400" />
              </div>
            </CardHeader>
          </Card>
        </Link>
      </div>

      {/* Interactive Phase 2 Labs */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <h2 className="text-sm font-bold tracking-tight">
            Laboratorë Interaktivë
          </h2>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/practice/dictation" className="block group">
            <Card className="h-full border-sky-500/30 bg-card/85 transition-shadow group-hover:shadow-md">
              <CardHeader className="p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300">
                    <Headphones className="h-4 w-4" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-sky-600 transition-colors" />
                </div>
                <CardTitle className="text-sm pt-1">
                  Diktat Ditor (Daily Dictation)
                </CardTitle>
                <CardDescription className="text-xs">
                  Dëgjo Zë AI, shkruaj dhe shih gabimet fjalë për fjalë.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/practice/shadowing" className="block group">
            <Card className="h-full border-amber-500/30 bg-card/85 transition-shadow group-hover:shadow-md">
              <CardHeader className="p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300">
                    <Mic className="h-4 w-4" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-amber-600 transition-colors" />
                </div>
                <CardTitle className="text-sm pt-1">
                  Shadowing Mode
                </CardTitle>
                <CardDescription className="text-xs">
                  Imito ritmin, regjistro zërin tënd dhe krahaso shqiptimin.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/practice/numbers" className="block group">
            <Card className="h-full border-indigo-500/30 bg-card/85 transition-shadow group-hover:shadow-md">
              <CardHeader className="p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                    <Hash className="h-4 w-4" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-indigo-600 transition-colors" />
                </div>
                <CardTitle className="text-sm pt-1">
                  Dëgjim Numrash
                </CardTitle>
                <CardDescription className="text-xs">
                  Orë, data, çmime e telefona në fjali reale (Numblr-style).
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/practice/vocab-test" className="block group">
            <Card className="h-full border-emerald-500/30 bg-card/85 transition-shadow group-hover:shadow-md">
              <CardHeader className="p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    <Award className="h-4 w-4" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-emerald-600 transition-colors" />
                </div>
                <CardTitle className="text-sm pt-1">
                  Test Your Vocab
                </CardTitle>
                <CardDescription className="text-xs">
                  Mat sa fjalë njeh (A1–C2) dhe shto të rejat direkt në SRS.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>
        </div>
      </div>

      {/* Advanced AI & International Prep Labs (Phase 3) */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          <h2 className="text-sm font-bold tracking-tight">
            Studio e Avancuar &amp; AI
          </h2>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/practice/graded" className="block group">
            <Card className="h-full border-emerald-500/30 bg-card/85 transition-shadow group-hover:shadow-md">
              <CardHeader className="p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    <BookOpen className="h-4 w-4" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-emerald-600 transition-colors" />
                </div>
                <CardTitle className="text-sm pt-1">
                  Artikuj të Graduar (3 Nivele)
                </CardTitle>
                <CardDescription className="text-xs">
                  12 tema reale në L1 (A1–A2), L2 (B1–B2) &amp; L3 (C1–C2).
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/practice/journal" className="block group">
            <Card className="h-full border-amber-500/30 bg-card/85 transition-shadow group-hover:shadow-md">
              <CardHeader className="p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300">
                    <PenLine className="h-4 w-4" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-amber-600 transition-colors" />
                </div>
                <CardTitle className="text-sm pt-1">
                  Ditari + Analizues Stili
                </CardTitle>
                <CardDescription className="text-xs">
                  Zbulo kalket shqip–anglisht (BeLikeNative) &amp; thjeshto stilin.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/practice/ai-chat" className="block group">
            <Card className="h-full border-sky-500/30 bg-card/85 transition-shadow group-hover:shadow-md">
              <CardHeader className="p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300">
                    <MessageSquare className="h-4 w-4" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-sky-600 transition-colors" />
                </div>
                <CardTitle className="text-sm pt-1">
                  Free AI Voice Chat
                </CardTitle>
                <CardDescription className="text-xs">
                  Bisedë e lirë me mikrofon + zë AI &amp; korrigjim në kohë reale.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/practice/intl-exams" className="block group">
            <Card className="h-full border-indigo-500/30 bg-card/85 transition-shadow group-hover:shadow-md">
              <CardHeader className="p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                    <GraduationCap className="h-4 w-4" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-indigo-600 transition-colors" />
                </div>
                <CardTitle className="text-sm pt-1">
                  IELTS &amp; TOEFL Mini-Prep
                </CardTitle>
                <CardDescription className="text-xs">
                  6 simulime me Reading, Listening, Writing &amp; Band/Score.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>
        </div>
      </div>

      {/* CEFR Level Filter Pills */}
      <div
        role="group"
        aria-label="Filtro sipas nivelit CEFR"
        className="flex flex-wrap items-center gap-1.5"
      >
        {(
          [
            ["all", "Të gjitha"],
            ["A1", "A1"],
            ["A2", "A2"],
            ["B1", "B1"],
            ["B2", "B2"],
            ["C1", "C1"],
            ["C2", "C2"],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setCefrFilter(val)}
            className={cn(
              "rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors",
              cefrFilter === val
                ? val === "C2"
                  ? "border-indigo-500 bg-indigo-500/15 text-indigo-800 dark:text-indigo-300"
                  : val === "C1"
                    ? "border-rose-500 bg-rose-500/15 text-rose-800 dark:text-rose-300"
                    : val === "B2"
                      ? "border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                      : val === "B1"
                        ? "border-violet-500 bg-violet-500/15 text-violet-800 dark:text-violet-300"
                        : val === "A2"
                          ? "border-sky-500 bg-sky-500/15 text-sky-800 dark:text-sky-300"
                          : "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                : "border-border text-muted-foreground hover:text-foreground"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 5 Tabs Bar */}
      <div
        role="tablist"
        aria-label="Kategoritë e praktikës"
        className="flex flex-wrap gap-1.5 rounded-xl border border-border/70 bg-muted/40 p-1"
      >
        {(
          [
            ["reading", `Lexim (${filteredReadings.length})`],
            ["listening", `Dëgjim (${filteredDialogues.length})`],
            ["pronunciation", `Shqiptim (${filteredPronDrills.length})`],
            ["writing", `Shkrim (${filteredWritingPrompts.length})`],
            ["speaking", `Biseda (${filteredSpeakingScenarios.length})`],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            role="tab"
            aria-selected={tab === val}
            onClick={() => setTab(val)}
            className={cn(
              "flex-1 min-w-[96px] rounded-lg px-2 py-2 text-xs font-bold transition-colors",
              tab === val
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === "reading" && (
        <div className="space-y-3">
          {filteredReadings.map((reading) => {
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
          {filteredDialogues.map((dial) => {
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
          {filteredPronDrills.map((drill) => {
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
                          variant="secondary"
                          className="text-[10px] font-bold"
                        >
                          {drill.cefr}
                        </Badge>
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

      {tab === "writing" && (
        <div className="space-y-3">
          {filteredWritingPrompts.map((prompt) => {
            const done = isCompleted(prompt.id);
            const scorePct = getScorePercent(prompt.id);
            return (
              <Link
                key={prompt.id}
                href={`/practice/writing/${prompt.id}`}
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
                          {prompt.cefr} • {writingGenreLabelSq[prompt.genre]}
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
                        {prompt.titleSq}
                      </h2>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {prompt.instructionsSq}
                      </p>
                      <div className="flex items-center gap-3 pt-1 text-[11px] font-medium text-muted-foreground">
                        <span>Min {prompt.minWords} fjalë</span>
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <Sparkles className="h-3.5 w-3.5" />+{prompt.xp} XP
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

      {tab === "speaking" && (
        <div className="space-y-3">
          {filteredSpeakingScenarios.map((scenario) => {
            const done = isCompleted(scenario.id);
            const scorePct = getScorePercent(scenario.id);
            return (
              <Link
                key={scenario.id}
                href={`/practice/speaking/${scenario.id}`}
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
                          {scenario.cefr} • {scenario.aiPersonaName}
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
                        {scenario.titleSq}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {scenario.settingSq}
                      </p>
                      <div className="flex items-center gap-3 pt-1 text-[11px] font-medium text-muted-foreground">
                        <span>{scenario.turns.length} hapa bisede</span>
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <Sparkles className="h-3.5 w-3.5" />+{scenario.xp} XP
                        </span>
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
    </div>
  );
}
