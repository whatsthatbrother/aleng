"use client";

import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Flame,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import type { CefrLevel } from "@aleng/content";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface LessonSummaryProps {
  lessonTitle: string;
  levelCode?: CefrLevel;
  accuracyPercent: number;
  xpEarned: number;
  perfectBonus: number;
  streakCurrent: number;
  savedToCloud: boolean;
  isCheckpoint?: boolean;
  checkpointPassed?: boolean;
  nextLessonId?: string;
  nextUnitTitleSq?: string;
  onRetry?: () => void;
}

export function LessonSummary({
  lessonTitle,
  levelCode = "A1",
  accuracyPercent,
  xpEarned,
  perfectBonus,
  streakCurrent,
  savedToCloud,
  isCheckpoint = false,
  checkpointPassed = false,
  nextLessonId,
  nextUnitTitleSq,
  onRetry,
}: LessonSummaryProps) {
  const showCheckpointFail = isCheckpoint && !checkpointPassed;
  const showCheckpointPass = isCheckpoint && checkpointPassed;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
      className="mx-auto w-full max-w-md space-y-6 py-6"
    >
      <div className="text-center space-y-3">
        <div
          className={cn(
            "mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ring-4",
            showCheckpointFail
              ? "bg-amber-500/20 text-amber-700 dark:text-amber-400 ring-amber-500/10"
              : "bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 ring-emerald-500/10"
          )}
        >
          {isCheckpoint ? (
            <Trophy className="h-9 w-9" />
          ) : (
            <Award className="h-9 w-9" />
          )}
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          {showCheckpointPass
            ? "Checkpoint-i u kalua!"
            : showCheckpointFail
              ? "Edhe pak!"
              : "Mësimi u përfundua!"}
        </h1>
        <p className="text-sm text-muted-foreground">{lessonTitle}</p>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <Card className="border-emerald-500/30 bg-emerald-500/10">
          <CardContent className="p-3.5 text-center space-y-1">
            <Sparkles className="mx-auto h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <div className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300">
              +{xpEarned}
            </div>
            <div className="text-[11px] font-medium text-muted-foreground">
              XP fituar
            </div>
          </CardContent>
        </Card>

        <Card className="border-sky-500/30 bg-sky-500/10">
          <CardContent className="p-3.5 text-center space-y-1">
            <Target className="mx-auto h-5 w-5 text-sky-600 dark:text-sky-400" />
            <div className="text-xl font-extrabold text-sky-700 dark:text-sky-300">
              {accuracyPercent}%
            </div>
            <div className="text-[11px] font-medium text-muted-foreground">
              Saktësia
            </div>
          </CardContent>
        </Card>

        <Card className="border-amber-500/30 bg-amber-500/10">
          <CardContent className="p-3.5 text-center space-y-1">
            <Flame className="mx-auto h-5 w-5 text-amber-600 dark:text-amber-400" />
            <div className="text-xl font-extrabold text-amber-700 dark:text-amber-300">
              {streakCurrent}
            </div>
            <div className="text-[11px] font-medium text-muted-foreground">
              Ditë streak
            </div>
          </CardContent>
        </Card>
      </div>

      {showCheckpointPass && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-center text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-300">
          <Trophy className="h-4 w-4 shrink-0" />
          {nextUnitTitleSq
            ? `U hap njësia e re: ${nextUnitTitleSq}!`
            : `Urime! Përfundove të gjitha njësitë e nivelit ${levelCode}!`}
        </div>
      )}

      {showCheckpointFail && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-center text-xs sm:text-sm font-semibold text-amber-800 dark:text-amber-300">
          Të duhen të paktën 80% për të hapur njësinë tjetër. Provo sërish tani!
        </div>
      )}

      {perfectBonus > 0 && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          Rezultat perfekt! +{perfectBonus} XP bonus
        </div>
      )}

      <div className="rounded-xl border border-border/70 bg-card/60 px-4 py-3 text-center text-xs text-muted-foreground">
        {savedToCloud ? (
          "Progresi u ruajt në llogarinë tënde në Supabase."
        ) : (
          <span>
            Ruajtur lokalisht si mysafir.{" "}
            <Link
              href="/login"
              className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              Hyr ose regjistrohu
            </Link>{" "}
            për ta sinkronizuar në cloud.
          </span>
        )}
      </div>

      <div className="space-y-2.5">
        {showCheckpointFail && onRetry && (
          <Button
            type="button"
            size="lg"
            onClick={onRetry}
            className="w-full h-12 bg-amber-600 text-white hover:bg-amber-500 dark:bg-amber-500 dark:text-zinc-950 dark:hover:bg-amber-400 font-semibold text-base"
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Provo sërish Checkpoint-in
          </Button>
        )}

        {nextLessonId && !showCheckpointFail && (
          <Link
            href={`/lesson/${nextLessonId}`}
            className={cn(
              buttonVariants({ size: "lg" }),
              "w-full h-12 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold text-base"
            )}
          >
            {showCheckpointPass && nextUnitTitleSq
              ? `Nis Njësinë e re: ${nextUnitTitleSq}`
              : "Mësimi tjetër"}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        )}

        <Link
          href={`/learn?level=${levelCode}`}
          className={cn(
            buttonVariants({
              variant: nextLessonId && !showCheckpointFail ? "outline" : "default",
              size: "lg",
            }),
            "w-full h-12 font-semibold text-base",
            (!nextLessonId || showCheckpointFail) &&
              "bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
          )}
        >
          Kthehu te harta
        </Link>
      </div>
    </motion.div>
  );
}
