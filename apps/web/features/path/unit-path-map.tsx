"use client";

import { motion } from "motion/react";
import {
  BookOpen,
  CheckCircle2,
  Lock,
  MessageCircle,
  Play,
  Sparkles,
} from "lucide-react";
import type { LessonData, LevelData } from "@aleng/content";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface UnitPathMapProps {
  level: LevelData;
  activeUnitLessons: LessonData[];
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

export function UnitPathMap({ level, activeUnitLessons }: UnitPathMapProps) {
  return (
    <div className="space-y-6">
      {/* Level Banner */}
      <Card className="border-emerald-500/30 bg-gradient-to-br from-emerald-950/50 via-card to-card">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-3 py-0.5 text-xs font-bold text-emerald-400">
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
            <span className="font-semibold text-foreground">0 / {level.units.length} njësi</span>
          </div>
          <Progress value={4} className="h-2" />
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
                    ? "border-emerald-400 bg-emerald-500 text-zinc-950 ring-4 ring-emerald-500/20"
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
                        isActive ? "text-emerald-400" : "text-muted-foreground"
                      )}
                    >
                      Njësia {unit.order} • {isActive ? "E hapur" : "E mbyllur"}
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
                      const firstLesson = lessonIdx === 0;

                      return (
                        <div
                          key={lesson.id}
                          className={cn(
                            "flex items-center justify-between gap-3 rounded-xl border p-3",
                            firstLesson
                              ? "border-emerald-500/40 bg-emerald-500/10"
                              : "border-border/60 bg-background/50"
                          )}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={cn(
                                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                                firstLesson
                                  ? "bg-emerald-500 text-zinc-950"
                                  : "bg-muted text-muted-foreground"
                              )}
                            >
                              <LessonIcon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold">
                                {lesson.titleSq}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {typeLabel} • {lesson.estMinutes} min • +
                                {lesson.xp} XP
                              </p>
                            </div>
                          </div>

                          <Button
                            size="sm"
                            variant={firstLesson ? "default" : "outline"}
                            className={cn(
                              "shrink-0 font-semibold",
                              firstLesson &&
                                "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                            )}
                            disabled={!firstLesson}
                            title="Lesson Player hapet në Fazën 1"
                          >
                            {firstLesson ? (
                              <>
                                <Play className="mr-1 h-3.5 w-3.5 fill-current" />
                                Fillo
                              </>
                            ) : (
                              "Së shpejti"
                            )}
                          </Button>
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
