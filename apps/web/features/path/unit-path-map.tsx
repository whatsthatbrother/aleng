"use client";

import Link from "next/link";
import { motion } from "motion/react";
import {
  BookOpen,
  CheckCircle2,
  Lock,
  MessageCircle,
  Play,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import type { LessonData, LevelData } from "@aleng/content";
import { useGuestState } from "@/lib/progress/guest-store";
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

interface UnitPathMapProps {
  level: LevelData;
  activeUnitLessons: LessonData[];
  isAuthenticated?: boolean;
  serverCompletedLessons?: Record<string, { bestScore: number }>;
}

const lessonIconByType: Record<string, typeof BookOpen> = {
  vocab: Sparkles,
  grammar: BookOpen,
  phrases: MessageCircle,
};

const lessonLabelByType: Record<string, string> = {
  vocab: "Fjalori",
  grammar: "Gramatika",
  phrases: "Fraza reale",
};

export function UnitPathMap({
  level,
  activeUnitLessons,
  isAuthenticated = false,
  serverCompletedLessons = {},
}: UnitPathMapProps) {
  const guestState = useGuestState();
  const completedMap = isAuthenticated
    ? serverCompletedLessons
    : guestState.completedLessons;

  const completedCountInUnit1 = activeUnitLessons.filter((l) =>
    Boolean(completedMap[l.id])
  ).length;
  const unit1Done =
    activeUnitLessons.length > 0 &&
    completedCountInUnit1 === activeUnitLessons.length;
  const completedUnitsCount = unit1Done ? 1 : 0;
  const levelProgressPercent = Math.max(
    4,
    Math.round((completedCountInUnit1 / (level.units.length * 3)) * 100)
  );

  return (
    <div className="space-y-6">
      {/* Level Banner */}
      <Card className="border-emerald-500/30 bg-gradient-to-br from-emerald-50 via-card to-card dark:from-emerald-950/50">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-3 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
              Niveli {level.code}
            </span>
            <span className="text-xs text-muted-foreground">
              {level.units.length} njësi
            </span>
          </div>
          <CardTitle className="text-xl mt-2">{level.titleSq}</CardTitle>
          <CardDescription>{level.canDoSq[0]}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Progresi i nivelit</span>
            <span className="font-semibold text-foreground">
              {completedUnitsCount} / {level.units.length} njësi
            </span>
          </div>
          <Progress value={levelProgressPercent} className="h-2" />
        </CardContent>
      </Card>

      {/* Vertical Winding Path */}
      <div className="relative space-y-5 pl-4 before:absolute before:left-[27px] before:top-6 before:bottom-6 before:w-0.5 before:bg-border/70">
        {level.units.map((unit, index) => {
          const isActive = index === 0;
          const offsetClass =
            index % 2 === 1 ? "sm:translate-x-2" : "sm:-translate-x-1";

          return (
            <motion.div
              key={unit.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: Math.min(index * 0.04, 0.3) }}
              className={cn("relative pl-10", offsetClass)}
            >
              {/* Node Circle */}
              <div
                className={cn(
                  "absolute left-0 top-5 flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-bold shadow-sm",
                  isActive
                    ? "border-emerald-500 bg-emerald-600 text-white ring-4 ring-emerald-500/20 dark:border-emerald-400 dark:bg-emerald-500 dark:text-zinc-950"
                    : "border-border bg-muted text-muted-foreground"
                )}
              >
                {isActive ? unit.order : <Lock className="h-3.5 w-3.5" />}
              </div>

              <Card
                className={cn(
                  "transition-all",
                  isActive
                    ? "border-emerald-500/50 bg-card shadow-md shadow-emerald-500/5"
                    : "border-border/60 bg-card/50 opacity-75"
                )}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "text-[11px] font-semibold uppercase tracking-wider",
                        isActive ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"
                      )}
                    >
                      Njësia {unit.order} •{" "}
                      {isActive
                        ? unit1Done
                          ? "Përfunduar"
                          : "E hapur"
                        : "E mbyllur"}
                    </span>
                    {!isActive && (
                      <Lock className="h-4 w-4 text-muted-foreground shrink-0" />
                    )}
                  </div>
                  <CardTitle className="text-base sm:text-lg">
                    {unit.titleSq}
                  </CardTitle>
                  <CardDescription className="text-xs sm:text-sm">
                    {unit.descriptionSq}
                  </CardDescription>
                </CardHeader>

                {isActive && (
                  <CardContent className="pt-2 space-y-2.5">
                    {activeUnitLessons.map((lesson, lessonIdx) => {
                      const LessonIcon =
                        lessonIconByType[lesson.type] ?? CheckCircle2;
                      const typeLabel =
                        lessonLabelByType[lesson.type] ?? lesson.type;

                      const completion = completedMap[lesson.id];
                      const isCompleted = Boolean(completion);
                      const prevLesson =
                        lessonIdx > 0
                          ? activeUnitLessons[lessonIdx - 1]
                          : null;
                      const isUnlocked =
                        lessonIdx === 0 ||
                        Boolean(prevLesson && completedMap[prevLesson.id]);
                      const isCurrent = isUnlocked && !isCompleted;

                      return (
                        <div
                          key={lesson.id}
                          className={cn(
                            "flex items-center justify-between gap-3 rounded-xl border p-3",
                            isCurrent &&
                              "border-emerald-500/40 bg-emerald-500/10",
                            isCompleted &&
                              "border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/20",
                            !isUnlocked &&
                              "border-border/60 bg-background/50 opacity-75"
                          )}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={cn(
                                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                                isCurrent && "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950",
                                isCompleted &&
                                  "bg-emerald-500/20 text-emerald-700 dark:text-emerald-400",
                                !isUnlocked && "bg-muted text-muted-foreground"
                              )}
                            >
                              {isCompleted ? (
                                <CheckCircle2 className="h-4 w-4" />
                              ) : (
                                <LessonIcon className="h-4 w-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold leading-snug">
                                {lesson.titleSq}
                              </p>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {typeLabel} • {lesson.estMinutes} min • +
                                {lesson.xp} XP
                                {completion &&
                                  ` • ${Math.round(completion.bestScore * 100)}%`}
                              </p>
                            </div>
                          </div>

                          {isUnlocked ? (
                            <Link
                              href={`/lesson/${lesson.id}`}
                              className={cn(
                                buttonVariants({
                                  size: "sm",
                                  variant: isCompleted ? "outline" : "default",
                                }),
                                "shrink-0 font-semibold",
                                isCurrent &&
                                  "bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
                              )}
                            >
                              {isCompleted ? (
                                <>
                                  <RotateCcw className="mr-1 h-3.5 w-3.5" />
                                  Përsërit
                                </>
                              ) : (
                                <>
                                  <Play className="mr-1 h-3.5 w-3.5 fill-current" />
                                  Fillo
                                </>
                              )}
                            </Link>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-border/60 px-2.5 py-1.5 text-xs font-medium text-muted-foreground shrink-0">
                              <Lock className="h-3 w-3" />
                              Mbyllur
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </CardContent>
                )}
              </Card>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
