"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  Headphones,
  Lock,
  MessageCircle,
  Mic,
  PenLine,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
  Volume2,
} from "lucide-react";
import type { CefrLevel, LevelData, UnitWithLessons } from "@aleng/content";
import {
  buildDailyPlan,
  DEFAULT_DAILY_MINUTES,
  DEFAULT_UNIT_UNLOCK_SCORE,
  groupUnitLessonsByDay,
  isUnitUnlocked,
  type DailyMinutes,
} from "@aleng/core";
import { getTodayGuestXp, useGuestState } from "@/lib/progress/guest-store";
import { TodayPlanCard } from "./today-plan-card";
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

export interface LevelPathData {
  level: LevelData;
  unitsWithLessons: UnitWithLessons[];
}

interface UnitPathMapProps {
  levelsData: LevelPathData[];
  initialLevelCode: CefrLevel;
  todayIso: string;
  isAuthenticated?: boolean;
  serverCompletedLessons?: Record<string, { bestScore: number }>;
  serverTodayXp?: number;
  serverDailyGoalXp?: number;
  serverDailyMinutes?: DailyMinutes;
  serverDueSrsCount?: number;
  serverUnresolvedMistakesCount?: number;
  serverCompletedDaysByLevel?: Record<string, number>;
  serverPassedExams?: Record<string, boolean>;
}

const lessonIconByType: Record<string, typeof BookOpen> = {
  vocab: Sparkles,
  grammar: BookOpen,
  phrases: MessageCircle,
  listening: Headphones,
  pron: Volume2,
  speaking: Mic,
  reading: BookOpen,
  writing: PenLine,
  review: RotateCcw,
  checkpoint: Trophy,
};

const lessonLabelByType: Record<string, string> = {
  vocab: "Fjalori",
  grammar: "Gramatika",
  phrases: "Fraza reale",
  listening: "Dëgjim & Dialog",
  pron: "Shqiptim",
  speaking: "Të folur",
  reading: "Lexim",
  writing: "Shkrim",
  review: "Përsëritje",
  checkpoint: "Checkpoint",
};

export function UnitPathMap({
  levelsData,
  initialLevelCode,
  todayIso,
  isAuthenticated = false,
  serverCompletedLessons = {},
  serverTodayXp = 0,
  serverDailyGoalXp = 20,
  serverDailyMinutes = DEFAULT_DAILY_MINUTES,
  serverDueSrsCount = 0,
  serverUnresolvedMistakesCount = 0,
  serverCompletedDaysByLevel = {},
  serverPassedExams = {},
}: UnitPathMapProps) {
  const guestState = useGuestState();
  const [selectedLevelCode, setSelectedLevelCode] =
    useState<CefrLevel>(initialLevelCode);
  const [expandedOverrides, setExpandedOverrides] = useState<
    Record<string, boolean>
  >({});

  const completedMap = isAuthenticated
    ? serverCompletedLessons
    : guestState.completedLessons;

  const activeLevelData =
    levelsData.find((entry) => entry.level.code === selectedLevelCode) ??
    levelsData[0]!;
  const { level, unitsWithLessons } = activeLevelData;

  const todayXp = isAuthenticated
    ? serverTodayXp
    : getTodayGuestXp(guestState, todayIso);
  const dailyGoalXp = isAuthenticated
    ? serverDailyGoalXp
    : guestState.dailyGoalXp;
  const dailyMinutes = isAuthenticated
    ? serverDailyMinutes
    : guestState.dailyMinutes;
  const dueSrsCount = isAuthenticated
    ? serverDueSrsCount
    : Object.values(guestState.srsCards).filter(
        (c) => c.due <= `${todayIso}T23:59:59.999Z`
      ).length;
  const unresolvedMistakesCount = isAuthenticated
    ? serverUnresolvedMistakesCount
    : guestState.mistakes.filter((m) => !m.resolved).length;

  const completedLessonIdSet = new Set(Object.keys(completedMap));
  const dailyPlan = buildDailyPlan({
    levelCode: level.code,
    units: unitsWithLessons.map(({ unit, lessons }) => ({
      unitId: unit.id,
      unitOrder: unit.order,
      titleSq: unit.titleSq,
      dialogueIds: unit.dialogueIds,
      readingIds: unit.readingIds,
      writingIds: unit.writingIds,
      lessons: lessons.map((l) => ({
        id: l.id,
        order: l.order,
        type: l.type,
        titleSq: l.titleSq,
        estMinutes: l.estMinutes,
        xp: l.xp,
        day: l.day,
        section: l.section,
      })),
    })),
    completedLessonIds: completedLessonIdSet,
    serverCompletedDaysCount: isAuthenticated
      ? (serverCompletedDaysByLevel[level.code] ?? 0)
      : undefined,
    dailyMinutes,
    dueSrsCount,
    unresolvedMistakesCount,
  });
  const dailyGoalPercent = Math.min(
    100,
    Math.round((todayXp / Math.max(1, dailyGoalXp)) * 100)
  );
  const dailyGoalMet = todayXp >= dailyGoalXp;

  const computeUnitStatuses = (entries: UnitWithLessons[]) =>
    entries.map((entry, idx) => {
      const prevEntry = idx > 0 ? entries[idx - 1] : undefined;
      const prevCheckpoint = prevEntry?.lessons.find(
        (l) => l.type === "checkpoint"
      );
      const prevCheckpointScore = prevCheckpoint
        ? (completedMap[prevCheckpoint.id]?.bestScore ?? null)
        : null;
      const unlockThreshold =
        prevEntry?.unit.unlockRule.minCheckpointScore ??
        DEFAULT_UNIT_UNLOCK_SCORE;

      const unlocked = isUnitUnlocked({
        unitOrder: entry.unit.order,
        previousUnitCheckpointScore: prevCheckpointScore,
        minCheckpointScore: unlockThreshold,
      });

      const ownCheckpoint = entry.lessons.find((l) => l.type === "checkpoint");
      const ownMin =
        entry.unit.unlockRule.minCheckpointScore ?? DEFAULT_UNIT_UNLOCK_SCORE;
      const ownCheckpointScore = ownCheckpoint
        ? (completedMap[ownCheckpoint.id]?.bestScore ?? null)
        : null;
      const passed =
        ownCheckpointScore !== null && ownCheckpointScore >= ownMin;

      return { unlocked, passed };
    });

  const unitStatuses = computeUnitStatuses(unitsWithLessons);

  const firstActiveIdx = unitStatuses.findIndex((s) => s.unlocked && !s.passed);
  const defaultExpandedId =
    firstActiveIdx >= 0
      ? unitsWithLessons[firstActiveIdx]?.unit.id
      : unitsWithLessons[0]?.unit.id;

  const totalLessonsCount = unitsWithLessons.reduce(
    (sum, entry) => sum + entry.lessons.length,
    0
  );
  const completedLessonsCount = unitsWithLessons.reduce(
    (sum, entry) =>
      sum + entry.lessons.filter((l) => Boolean(completedMap[l.id])).length,
    0
  );
  const completedUnitsCount = unitStatuses.filter((s) => s.passed).length;
  const levelProgressPercent =
    totalLessonsCount > 0
      ? Math.max(
          completedLessonsCount > 0 ? 4 : 0,
          Math.round((completedLessonsCount / totalLessonsCount) * 100)
        )
      : 0;

  const toggleUnit = (unitId: string, currentlyExpanded: boolean) => {
    setExpandedOverrides((prev) => ({
      ...prev,
      [unitId]: !currentlyExpanded,
    }));
  };

  return (
    <div className="space-y-5">
      {/* Level Switcher */}
      {levelsData.length > 1 && (
        <div
          role="tablist"
          aria-label="Nivelet CEFR"
          className="flex flex-wrap gap-2"
        >
          {levelsData.map(({ level: lvl, unitsWithLessons: lvlUnits }) => {
            const passedCount = computeUnitStatuses(lvlUnits).filter(
              (s) => s.passed
            ).length;
            const active = lvl.code === level.code;
            return (
              <button
                key={lvl.code}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedLevelCode(lvl.code)}
                className={cn(
                  "flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-bold transition-all",
                  active
                    ? lvl.code === "C2"
                      ? "border-indigo-500 bg-indigo-50 text-indigo-900 shadow-sm dark:bg-indigo-950/50 dark:text-indigo-200"
                      : lvl.code === "C1"
                        ? "border-rose-500 bg-rose-50 text-rose-900 shadow-sm dark:bg-rose-950/50 dark:text-rose-200"
                        : lvl.code === "B2"
                          ? "border-amber-500 bg-amber-50 text-amber-900 shadow-sm dark:bg-amber-950/50 dark:text-amber-200"
                          : lvl.code === "B1"
                            ? "border-violet-500 bg-violet-50 text-violet-900 shadow-sm dark:bg-violet-950/50 dark:text-violet-200"
                            : lvl.code === "A2"
                              ? "border-sky-500 bg-sky-50 text-sky-900 shadow-sm dark:bg-sky-950/50 dark:text-sky-200"
                              : "border-emerald-500 bg-emerald-50 text-emerald-900 shadow-sm dark:bg-emerald-950/50 dark:text-emerald-200"
                    : "border-border/80 bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                <span
                  className={cn(
                    "inline-flex h-5 items-center rounded-md px-1.5 text-[11px] font-extrabold",
                    active
                      ? lvl.code === "C2"
                        ? "bg-indigo-600 text-white dark:bg-indigo-500 dark:text-zinc-950"
                        : lvl.code === "C1"
                          ? "bg-rose-600 text-white dark:bg-rose-500 dark:text-zinc-950"
                          : lvl.code === "B2"
                            ? "bg-amber-600 text-white dark:bg-amber-500 dark:text-zinc-950"
                            : lvl.code === "B1"
                              ? "bg-violet-600 text-white dark:bg-violet-500 dark:text-zinc-950"
                              : lvl.code === "A2"
                                ? "bg-sky-600 text-white dark:bg-sky-500 dark:text-zinc-950"
                                : "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {lvl.code}
                </span>
                <span>{lvl.titleSq.replace(/\s*\([^)]+\)$/, "")}</span>
                <span className="text-[11px] font-semibold opacity-75">
                  {passedCount}/{lvlUnits.length}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Today's Daily Plan Card */}
      {dailyPlan && <TodayPlanCard plan={dailyPlan} />}

      {/* Level + Daily Goal Summary */}
      <div className="grid gap-3 md:grid-cols-3">
        <Card
          className={cn(
            "md:col-span-2 bg-gradient-to-br via-card to-card",
            level.code === "C2"
              ? "border-indigo-500/30 from-indigo-50 dark:from-indigo-950/50"
              : level.code === "C1"
                ? "border-rose-500/30 from-rose-50 dark:from-rose-950/50"
                : level.code === "B2"
                  ? "border-amber-500/30 from-amber-50 dark:from-amber-950/50"
                  : level.code === "B1"
                    ? "border-violet-500/30 from-violet-50 dark:from-violet-950/50"
                    : level.code === "A2"
                      ? "border-sky-500/30 from-sky-50 dark:from-sky-950/50"
                      : "border-emerald-500/30 from-emerald-50 dark:from-emerald-950/50"
          )}
        >
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-3 py-0.5 text-xs font-bold",
                  level.code === "C2"
                    ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-400"
                    : level.code === "C1"
                      ? "bg-rose-500/15 text-rose-700 dark:text-rose-400"
                      : level.code === "B2"
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                        : level.code === "B1"
                          ? "bg-violet-500/15 text-violet-700 dark:text-violet-400"
                          : level.code === "A2"
                            ? "bg-sky-500/15 text-sky-700 dark:text-sky-400"
                            : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                )}
              >
                Niveli {level.code}
              </span>
              <span className="text-xs text-muted-foreground">
                {unitsWithLessons.length} njësi • {totalLessonsCount} mësime
              </span>
            </div>
            <CardTitle className="text-xl mt-2">{level.titleSq}</CardTitle>
            <CardDescription>{level.canDoSq[0]}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Progresi i nivelit</span>
              <span className="font-semibold text-foreground">
                {completedUnitsCount} / {unitsWithLessons.length} njësi ({completedLessonsCount}/{totalLessonsCount} mësime)
              </span>
            </div>
            <Progress value={levelProgressPercent} className="h-2" />
          </CardContent>
        </Card>

        <Card
          className={cn(
            "border-border/80",
            dailyGoalMet &&
              "border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/20"
          )}
        >
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400">
                <Target className="h-4 w-4" />
                Qëllimi ditor
              </span>
              {dailyGoalMet && (
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  Arritur!
                </span>
              )}
            </div>
            <CardTitle className="text-2xl font-extrabold mt-1">
              {todayXp} / {dailyGoalXp}{" "}
              <span className="text-sm font-semibold text-muted-foreground">
                XP
              </span>
            </CardTitle>
            <CardDescription className="text-xs">
              {dailyGoalMet
                ? "E ke përmbushur objektivin e sotëm!"
                : `Edhe ${Math.max(0, dailyGoalXp - todayXp)} XP për objektivin ditor`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Progress value={dailyGoalPercent} className="h-2" />
          </CardContent>
        </Card>
      </div>

      {/* Vertical Winding Path */}
      <div className="relative space-y-5 pl-4 before:absolute before:left-[27px] before:top-6 before:bottom-6 before:w-0.5 before:bg-border/70">
        {unitsWithLessons.map(({ unit, lessons }, index) => {
          const status = unitStatuses[index]!;
          const isUnlocked = status.unlocked;
          const isPassed = status.passed;
          const isExpanded =
            isUnlocked &&
            (expandedOverrides[unit.id] ?? unit.id === defaultExpandedId);
          const completedInUnit = lessons.filter((l) =>
            Boolean(completedMap[l.id])
          ).length;

          const offsetClass =
            index % 2 === 1 ? "sm:translate-x-2" : "sm:-translate-x-1";

          return (
            <motion.div
              key={unit.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: Math.min(index * 0.03, 0.25) }}
              className={cn("relative pl-10", offsetClass)}
            >
              {/* Node Circle */}
              <div
                className={cn(
                  "absolute left-0 top-5 flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-bold shadow-sm",
                  isPassed
                    ? "border-emerald-500 bg-emerald-500 text-white dark:text-zinc-950"
                    : isUnlocked
                      ? "border-emerald-500 bg-emerald-600 text-white ring-4 ring-emerald-500/20 dark:border-emerald-400 dark:bg-emerald-500 dark:text-zinc-950"
                      : "border-border bg-muted text-muted-foreground"
                )}
              >
                {isPassed ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : isUnlocked ? (
                  unit.order
                ) : (
                  <Lock className="h-3.5 w-3.5" />
                )}
              </div>

              <Card
                className={cn(
                  "transition-all",
                  isUnlocked
                    ? "border-emerald-500/50 bg-card shadow-md shadow-emerald-500/5"
                    : "border-border/60 bg-card/50 opacity-75"
                )}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "text-[11px] font-semibold uppercase tracking-wider",
                        isUnlocked
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-muted-foreground"
                      )}
                    >
                      Njësia {unit.order} •{" "}
                      {isPassed
                        ? "Përfunduar"
                        : isUnlocked
                          ? `E hapur (${completedInUnit}/${lessons.length})`
                          : "E mbyllur"}
                    </span>

                    {isUnlocked ? (
                      <button
                        type="button"
                        onClick={() => toggleUnit(unit.id, isExpanded)}
                        className="inline-flex items-center gap-1 rounded-lg border border-border/80 px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                        aria-expanded={isExpanded}
                      >
                        {isExpanded ? (
                          <>
                            Mbyll
                            <ChevronUp className="h-3.5 w-3.5" />
                          </>
                        ) : (
                          <>
                            Shfaq mësimet
                            <ChevronDown className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    ) : (
                      <Lock className="h-4 w-4 text-muted-foreground shrink-0" />
                    )}
                  </div>

                  <CardTitle className="text-base sm:text-lg">
                    {unit.titleSq}
                  </CardTitle>
                  <CardDescription className="text-xs sm:text-sm">
                    {unit.descriptionSq}
                  </CardDescription>

                  {!isUnlocked && (
                    <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400 pt-1">
                      Kalo Checkpoint-in e Njësisë {unit.order - 1} (≥ 80%) për
                      ta hapur këtë njësi.
                    </p>
                  )}
                </CardHeader>

                {isExpanded && (
                  <CardContent className="pt-2 space-y-4">
                    {(() => {
                      const lessonIndexById = new Map<string, number>();
                      lessons.forEach((l, idx) => lessonIndexById.set(l.id, idx));
                      const dayGroups = groupUnitLessonsByDay(
                        lessons.map((l) => ({
                          id: l.id,
                          order: l.order,
                          type: l.type,
                          titleSq: l.titleSq,
                          estMinutes: l.estMinutes,
                          xp: l.xp,
                          day: l.day,
                          section: l.section,
                        }))
                      );
                      const lessonById = new Map(lessons.map((l) => [l.id, l]));

                      return dayGroups.map((group) => {
                        const groupCompletedCount = group.lessons.filter((l) =>
                          Boolean(completedMap[l.id])
                        ).length;
                        const groupAllDone =
                          group.lessons.length > 0 &&
                          groupCompletedCount === group.lessons.length;

                        return (
                          <div
                            key={`${unit.id}-day-${group.unitDay}`}
                            className="space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={cn(
                                    "inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold",
                                    groupAllDone
                                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                      : "bg-muted text-foreground"
                                  )}
                                >
                                  Dita {group.unitDay}
                                </span>
                                {group.sectionTitleSq && (
                                  <span className="text-[11px] font-medium text-muted-foreground">
                                    {group.sectionTitleSq}
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] font-semibold text-muted-foreground">
                                {groupCompletedCount}/{group.lessons.length} mësime
                              </span>
                            </div>

                            <div className="space-y-2">
                              {group.lessons.map((groupLesson) => {
                                const lesson = lessonById.get(groupLesson.id);
                                if (!lesson) return null;
                                const lessonIdx =
                                  lessonIndexById.get(lesson.id) ?? 0;
                                const LessonIcon =
                                  lessonIconByType[lesson.type] ?? CheckCircle2;
                                const typeLabel =
                                  lessonLabelByType[lesson.type] ?? lesson.type;

                                const completion = completedMap[lesson.id];
                                const isCompleted = Boolean(completion);
                                const isCheckpoint =
                                  lesson.type === "checkpoint";
                                const checkpointNeedsRetry =
                                  isCheckpoint &&
                                  completion !== undefined &&
                                  completion.bestScore <
                                    (unit.unlockRule.minCheckpointScore ??
                                      DEFAULT_UNIT_UNLOCK_SCORE);

                                const prevLesson =
                                  lessonIdx > 0 ? lessons[lessonIdx - 1] : null;
                                const lessonUnlocked =
                                  lessonIdx === 0 ||
                                  Boolean(
                                    prevLesson && completedMap[prevLesson.id]
                                  );
                                const isCurrent =
                                  (lessonUnlocked && !isCompleted) ||
                                  checkpointNeedsRetry;

                                return (
                                  <div
                                    key={lesson.id}
                                    className={cn(
                                      "flex items-center justify-between gap-3 rounded-xl border p-3",
                                      checkpointNeedsRetry &&
                                        "border-amber-500/50 bg-amber-50/70 dark:bg-amber-950/20",
                                      isCurrent &&
                                        !checkpointNeedsRetry &&
                                        "border-emerald-500/40 bg-emerald-500/10",
                                      isCompleted &&
                                        !checkpointNeedsRetry &&
                                        "border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/20",
                                      !lessonUnlocked &&
                                        "border-border/60 bg-background/50 opacity-75"
                                    )}
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div
                                        className={cn(
                                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                                          checkpointNeedsRetry &&
                                            "bg-amber-600 text-white dark:bg-amber-500 dark:text-zinc-950",
                                          isCurrent &&
                                            !checkpointNeedsRetry &&
                                            "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950",
                                          isCompleted &&
                                            !checkpointNeedsRetry &&
                                            "bg-emerald-500/20 text-emerald-700 dark:text-emerald-400",
                                          !lessonUnlocked &&
                                            "bg-muted text-muted-foreground"
                                        )}
                                      >
                                        {isCompleted && !checkpointNeedsRetry ? (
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
                                          {isCheckpoint &&
                                            (!completion ||
                                              checkpointNeedsRetry) &&
                                            " • Kërkon ≥ 80%"}
                                        </p>
                                      </div>
                                    </div>

                                    {lessonUnlocked ? (
                                      <Link
                                        href={`/lesson/${lesson.id}`}
                                        className={cn(
                                          buttonVariants({
                                            size: "sm",
                                            variant:
                                              isCompleted &&
                                              !checkpointNeedsRetry
                                                ? "outline"
                                                : "default",
                                          }),
                                          "shrink-0 font-semibold",
                                          checkpointNeedsRetry &&
                                            "bg-amber-600 text-white hover:bg-amber-500 dark:bg-amber-500 dark:text-zinc-950",
                                          isCurrent &&
                                            !checkpointNeedsRetry &&
                                            "bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
                                        )}
                                      >
                                        {checkpointNeedsRetry ? (
                                          <>
                                            <RotateCcw className="mr-1 h-3.5 w-3.5" />
                                            Riprovo
                                          </>
                                        ) : isCompleted ? (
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
                            </div>
                          </div>
                        );
                      });
                    })()}

                    {isUnlocked &&
                      ((unit.dialogueIds?.length ?? 0) > 0 ||
                        (unit.readingIds?.length ?? 0) > 0 ||
                        (unit.pronDrillIds?.length ?? 0) > 0 ||
                        (unit.speakingIds?.length ?? 0) > 0 ||
                        (unit.writingIds?.length ?? 0) > 0) && (
                        <div className="mt-2 rounded-xl border border-dashed border-border/80 bg-muted/25 p-3 space-y-2">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                            Praktika e kësaj njësie
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {(unit.dialogueIds ?? []).map((id) => (
                              <Link
                                key={id}
                                href={`/practice/listening/${id}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-background px-2.5 py-1 text-xs font-semibold hover:border-emerald-500/50"
                              >
                                <Headphones className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                                Dialog dëgjimi
                              </Link>
                            ))}
                            {(unit.readingIds ?? []).map((id) => (
                              <Link
                                key={id}
                                href={`/practice/reading/${id}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-background px-2.5 py-1 text-xs font-semibold hover:border-emerald-500/50"
                              >
                                <BookOpen className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                Histori leximi
                              </Link>
                            ))}
                            {(unit.pronDrillIds ?? []).map((id) => (
                              <Link
                                key={id}
                                href={`/practice/pronunciation/${id}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-background px-2.5 py-1 text-xs font-semibold hover:border-emerald-500/50"
                              >
                                <Volume2 className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                                Shqiptim
                              </Link>
                            ))}
                            {(unit.speakingIds ?? []).map((id) => (
                              <Link
                                key={id}
                                href={`/practice/speaking/${id}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-background px-2.5 py-1 text-xs font-semibold hover:border-emerald-500/50"
                              >
                                <Mic className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                                Bisedë (Speaking)
                              </Link>
                            ))}
                            {(unit.writingIds ?? []).map((id) => (
                              <Link
                                key={id}
                                href={`/practice/writing/${id}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-background px-2.5 py-1 text-xs font-semibold hover:border-emerald-500/50"
                              >
                                <PenLine className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                                Detyrë shkrimi
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                  </CardContent>
                )}
              </Card>
            </motion.div>
          );
        })}

        {/* Final Exam Milestone Card */}
        <div className="relative pl-10">
          <div
            className={cn(
              "absolute left-0 top-5 flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-bold shadow-sm",
              (isAuthenticated
                ? Boolean(serverPassedExams[level.code])
                : Boolean(guestState.examResults[level.code]?.passed))
                ? "border-amber-500 bg-amber-500 text-zinc-950"
                : "border-indigo-500/70 bg-indigo-600 text-white dark:bg-indigo-500 dark:text-zinc-950"
            )}
          >
            <GraduationCap className="h-4 w-4" />
          </div>

          <Card className="border-indigo-500/40 bg-gradient-to-br from-indigo-50/70 via-card to-card dark:from-indigo-950/30 shadow-sm">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
                  Mbyllja e Nivelit {level.code} • Certifikim
                </span>
                {(isAuthenticated
                  ? Boolean(serverPassedExams[level.code])
                  : Boolean(guestState.examResults[level.code]?.passed)) && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    Certifikuar
                  </span>
                )}
              </div>
              <CardTitle className="text-base sm:text-lg">
                Provimi Final {level.code}
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Njësi të përfunduara: {completedUnitsCount}/{unitsWithLessons.length} •
                Vlerësim në 5 aftësi (≥ 75%) për certifikatën {level.code}.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-1">
              <Link
                href={`/exams/${level.code}`}
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "inline-flex items-center gap-1.5 bg-indigo-600 text-white hover:bg-indigo-500 dark:bg-indigo-500 dark:text-zinc-950 font-bold"
                )}
              >
                <span>Hap Provimin {level.code}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
