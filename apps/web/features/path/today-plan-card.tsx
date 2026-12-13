"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  Headphones,
  Mic,
  PenLine,
  Play,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import type { DailyPlanSummary } from "@aleng/core";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const practiceIconByKind = {
  dictation: Headphones,
  shadowing: Mic,
  reading: BookOpen,
  dialogue: Headphones,
  writing: PenLine,
} as const;

export function TodayPlanCard({ plan }: { plan: DailyPlanSummary }) {
  const completedLessonsToday = plan.newLessons.filter((l) => l.completed).length;
  const totalLessonsToday = plan.newLessons.length;
  const lessonsPercent =
    totalLessonsToday > 0
      ? Math.round((completedLessonsToday / totalLessonsToday) * 100)
      : 100;
  const nextLesson = plan.newLessons.find((l) => !l.completed);
  const PracticeIcon = practiceIconByKind[plan.practiceActivity.kind];

  return (
    <Card className="border-emerald-500/40 bg-gradient-to-br from-emerald-50/70 via-card to-card dark:from-emerald-950/30 shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-0.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
            <CalendarDays className="h-3.5 w-3.5" />
            Plani i sotëm
          </span>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-background/70 px-2 py-0.5 font-semibold text-foreground">
              <Clock className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
              {plan.dailyMinutes} min/ditë
            </span>
            <Link
              href="/profile"
              className="text-[11px] font-medium underline underline-offset-2 hover:text-foreground"
            >
              Ndrysho kohën
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-2 pt-1">
          <CardTitle className="text-lg sm:text-xl">
            Dita {plan.currentDay} nga {plan.totalDays} e {plan.levelCode}
          </CardTitle>
          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            {plan.completedDaysCount} / {plan.totalDays} ditë të kryera
          </span>
        </div>
        <CardDescription className="text-xs sm:text-sm">
          Njësia {plan.unitOrder}: {plan.unitTitleSq} • Plani ~
          {plan.totalEstimatedMinutes} min i ndarë në 3 hapa
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        {/* Progress bar for today's lessons */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-muted-foreground">
              Progresi i mësimeve të sotme
            </span>
            <span className="font-bold">
              {completedLessonsToday}/{totalLessonsToday} mësime
            </span>
          </div>
          <Progress value={lessonsPercent} className="h-2" />
        </div>

        {/* 1. New Lessons (~35-40 min for 60m plan) */}
        <div className="rounded-xl border border-border/70 bg-background/70 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                1. Mësimet e reja
              </span>
            </div>
            <span className="text-xs font-semibold text-muted-foreground">
              ~{plan.newLessonsMinutes} min
            </span>
          </div>

          <div className="space-y-1.5">
            {plan.newLessons.map((lesson) => {
              const isNext = nextLesson?.id === lesson.id;
              return (
                <div
                  key={lesson.id}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs",
                    lesson.completed
                      ? "border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/20"
                      : isNext
                        ? "border-emerald-500/50 bg-emerald-500/10"
                        : "border-border/60 bg-card"
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {lesson.completed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <Play className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                    <span className="font-semibold truncate">
                      {lesson.titleSq}
                    </span>
                  </div>
                  <Link
                    href={`/lesson/${lesson.id}`}
                    className={cn(
                      buttonVariants({
                        size: "sm",
                        variant: lesson.completed ? "outline" : "default",
                      }),
                      "h-7 px-2.5 text-[11px] font-semibold shrink-0",
                      !lesson.completed &&
                        isNext &&
                        "bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950"
                    )}
                  >
                    {lesson.completed ? "Përsërit" : "Fillo"}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>

        {/* 2 & 3: SRS Review + Practice Activity */}
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="flex flex-col justify-between gap-2 rounded-xl border border-border/70 bg-background/70 p-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                  <RotateCcw className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  2. SRS &amp; Gabimet
                </span>
                <span className="text-xs font-semibold text-muted-foreground">
                  ~{plan.srsReviewMinutes} min
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {plan.dueSrsCount > 0 || plan.unresolvedMistakesCount > 0
                  ? `${plan.dueSrsCount} karta SRS për përsëritje • ${plan.unresolvedMistakesCount} gabime aktive`
                  : "Përsërit fjalorin e mësuar dhe forco kujtesën afatgjatë"}
              </p>
            </div>
            <Link
              href="/review"
              className={cn(
                buttonVariants({ size: "sm", variant: "outline" }),
                "w-full justify-between text-xs font-semibold"
              )}
            >
              <span>Hap Përsëritjen</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex flex-col justify-between gap-2 rounded-xl border border-border/70 bg-background/70 p-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                  <PracticeIcon className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  3. {plan.practiceActivity.titleSq}
                </span>
                <span className="text-xs font-semibold text-muted-foreground">
                  ~{plan.practiceActivity.estMinutes} min
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {plan.practiceActivity.subtitleSq}
              </p>
            </div>
            <Link
              href={plan.practiceActivity.href}
              className={cn(
                buttonVariants({ size: "sm", variant: "outline" }),
                "w-full justify-between text-xs font-semibold"
              )}
            >
              <span>Fillo praktikën</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
