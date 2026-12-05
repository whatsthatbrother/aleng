"use client";

import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Flame,
  Sparkles,
  Target,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface LessonSummaryProps {
  lessonTitle: string;
  accuracyPercent: number;
  xpEarned: number;
  perfectBonus: number;
  streakCurrent: number;
  savedToCloud: boolean;
  nextLessonId?: string;
}

export function LessonSummary({
  lessonTitle,
  accuracyPercent,
  xpEarned,
  perfectBonus,
  streakCurrent,
  savedToCloud,
  nextLessonId,
}: LessonSummaryProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
      className="mx-auto w-full max-w-md space-y-6 py-6"
    >
      <div className="text-center space-y-3">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 ring-4 ring-emerald-500/10">
          <Award className="h-9 w-9" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Mësimi u përfundua!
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
        {nextLessonId && (
          <Link
            href={`/lesson/${nextLessonId}`}
            className={cn(
              buttonVariants({ size: "lg" }),
              "w-full h-12 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold text-base"
            )}
          >
            Mësimi tjetër
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        )}

        <Link
          href="/learn"
          className={cn(
            buttonVariants({
              variant: nextLessonId ? "outline" : "default",
              size: "lg",
            }),
            "w-full h-12 font-semibold text-base",
            !nextLessonId &&
              "bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
          )}
        >
          Kthehu te harta
        </Link>
      </div>
    </motion.div>
  );
}
