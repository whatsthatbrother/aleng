"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Flame,
  Headphones,
  Lock,
  LogIn,
  LogOut,
  Mic,
  PenLine,
  Settings2,
  Shield,
  Sparkles,
  Target,
  Trophy,
  User,
} from "lucide-react";
import {
  ACHIEVEMENT_DEFS,
  ALLOWED_DAILY_MINUTES,
  evaluateAchievements,
  type DailyMinutes,
} from "@aleng/core";
import { Badge } from "@/components/ui/badge";
import {
  getTodayGuestXp,
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import {
  signOutAction,
  updateProfilePrefsAction,
} from "@/features/auth/actions";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export interface PracticeCounts {
  readingsDone: number;
  dialoguesDone: number;
  pronDone: number;
  writingOrSpeakingDone: number;
  todayActivities: number;
}

export interface ProfileSummary {
  displayName: string;
  email?: string;
  nativeDialect: "geg" | "tosk";
  goal: "work" | "travel" | "study" | "diaspora";
  accentPref: AccentPref;
  dailyGoalXp: number;
  dailyMinutes: DailyMinutes;
  currentLevel: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
  totalXp: number;
  todayXp: number;
  streakCurrent: number;
  streakLongest: number;
  streakFreezes: number;
  completedLessonsCount: number;
  completedUnitsCount: number;
  lessonScores: Record<string, number>;
  practiceCounts: PracticeCounts;
  examResults?: Record<string, { bestScore: number; passed: boolean }>;
}

export interface CheckpointSpec {
  unitId: string;
  checkpointId: string;
  minScore: number;
}

export interface LevelMasterySpec {
  code: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
  titleSq: string;
  totalUnits: number;
  totalLessons: number;
  lessonIds: string[];
  checkpoints: CheckpointSpec[];
}

const goalLabels: Record<ProfileSummary["goal"], string> = {
  work: "Punë",
  travel: "Udhëtim",
  study: "Studime",
  diaspora: "Diasporë",
};

const dailyGoalOptions = [10, 20, 30, 50] as const;

export function ProfileView({
  serverProfile,
  todayIso,
  totalLessons,
  levelMasterySpecs,
}: {
  serverProfile: ProfileSummary | null;
  todayIso: string;
  totalLessons: number;
  levelMasterySpecs: LevelMasterySpec[];
}) {
  const guest = useGuestState();
  const [isPending, startTransition] = useTransition();
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const isAuth = Boolean(serverProfile);
  const displayName = serverProfile?.displayName ?? guest.displayName;
  const accentPref = serverProfile?.accentPref ?? guest.accentPref;
  const dailyGoalXp = serverProfile?.dailyGoalXp ?? guest.dailyGoalXp;
  const dailyMinutes = serverProfile?.dailyMinutes ?? guest.dailyMinutes;
  const totalXp = serverProfile?.totalXp ?? guest.totalXp;
  const todayXp = serverProfile
    ? serverProfile.todayXp
    : getTodayGuestXp(guest, todayIso);
  const streakCurrent = serverProfile?.streakCurrent ?? guest.streak.current;
  const streakLongest = serverProfile?.streakLongest ?? guest.streak.longest;
  const streakFreezes = serverProfile?.streakFreezes ?? guest.streak.freezes;

  const allCheckpoints = levelMasterySpecs.flatMap((l) => l.checkpoints);

  const completedCount = serverProfile
    ? serverProfile.completedLessonsCount
    : Object.keys(guest.completedLessons).length;
  const completedUnitsCount = serverProfile
    ? serverProfile.completedUnitsCount
    : allCheckpoints.filter((spec) => {
        const entry = guest.completedLessons[spec.checkpointId];
        return entry !== undefined && entry.bestScore >= spec.minScore;
      }).length;

  const goal = serverProfile?.goal ?? guest.goal;
  const dialect = serverProfile?.nativeDialect ?? guest.nativeDialect;
  const currentLevel =
    serverProfile?.currentLevel ?? guest.placementResult?.estimatedCefr ?? "A1";

  const guestPracticeValues = Object.values(guest.completedPractice);
  const guestLessonValues = Object.values(guest.completedLessons);

  const practiceCounts: PracticeCounts = serverProfile
    ? serverProfile.practiceCounts
    : {
        readingsDone: guestPracticeValues.filter((p) => p.kind === "reading")
          .length,
        dialoguesDone: guestPracticeValues.filter((p) => p.kind === "dialogue")
          .length,
        pronDone: guestPracticeValues.filter((p) => p.kind === "pron").length,
        writingOrSpeakingDone: guestPracticeValues.filter(
          (p) => p.kind === "writing" || p.kind === "speaking"
        ).length,
        todayActivities:
          guestPracticeValues.filter((p) =>
            p.completedAt.startsWith(todayIso)
          ).length +
          guestLessonValues.filter((l) => l.completedAt.startsWith(todayIso))
            .length,
      };

  const unlockedSlugs = new Set(
    evaluateAchievements({
      totalXp,
      streakLongest: Math.max(streakCurrent, streakLongest),
      completedLessonsCount: completedCount,
      passedUnitsCount: completedUnitsCount,
      readingsDone: practiceCounts.readingsDone,
      dialoguesDone: practiceCounts.dialoguesDone,
      pronDone: practiceCounts.pronDone,
      writingOrSpeakingDone: practiceCounts.writingOrSpeakingDone,
    })
  );

  const dailyQuests = [
    {
      id: "quest-xp-20",
      titleSq: "Fito 20 XP sot",
      current: Math.min(20, todayXp),
      target: 20,
      xpReward: 10,
    },
    {
      id: "quest-lesson-1",
      titleSq: "Përfundo 1 mësim ose praktikë",
      current: Math.min(1, practiceCounts.todayActivities),
      target: 1,
      xpReward: 15,
    },
    {
      id: "quest-practice-1",
      titleSq: "Praktiko Lexim, Shkrim ose Bisedë",
      current: Math.min(
        1,
        practiceCounts.readingsDone + practiceCounts.writingOrSpeakingDone
      ),
      target: 1,
      xpReward: 15,
    },
  ];

  const badgeIconMap: Record<string, typeof Award> = {
    award: Award,
    sparkles: Sparkles,
    flame: Flame,
    trophy: Trophy,
    book: BookOpen,
    headphones: Headphones,
    mic: Mic,
    pen: PenLine,
  };

  const dailyGoalPercent = Math.min(
    100,
    Math.round((todayXp / Math.max(1, dailyGoalXp)) * 100)
  );
  const getLessonBestScore = (lessonId: string): number | undefined =>
    serverProfile
      ? serverProfile.lessonScores[lessonId]
      : guest.completedLessons[lessonId]?.bestScore;

  const applyPrefsUpdate = (patch: {
    accentPref?: AccentPref;
    dailyGoalXp?: number;
    dailyMinutes?: DailyMinutes;
    nativeDialect?: "geg" | "tosk";
    goal?: "work" | "travel" | "study" | "diaspora";
  }) => {
    setSaveNotice(null);
    if (!isAuth) {
      saveGuestPrefs(patch);
      setSaveNotice("Preferencat u ruajtën lokalisht.");
      return;
    }

    startTransition(async () => {
      const res = await updateProfilePrefsAction({
        accentPref: patch.accentPref ?? accentPref,
        dailyGoalXp: patch.dailyGoalXp ?? dailyGoalXp,
        dailyMinutes: patch.dailyMinutes ?? dailyMinutes,
        nativeDialect: patch.nativeDialect ?? dialect,
        goal: patch.goal ?? goal,
      });
      if (res.error) {
        setSaveNotice(res.error);
      } else if (res.success) {
        setSaveNotice(res.success);
      }
    });
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">
        Profili &amp; Statistikat
      </h1>

      <Card className="border-border/70">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                <User className="h-6 w-6" />
              </div>
              <div>
                <CardTitle className="text-lg">{displayName}</CardTitle>
                <CardDescription className="text-xs">
                  {isAuth
                    ? serverProfile?.email ?? "Llogari e lidhur me Supabase"
                    : "Modalitet mysafir (ruajtje lokale)"}
                </CardDescription>
              </div>
            </div>

            {isAuth ? (
              <form action={signOutAction}>
                <Button type="submit" variant="outline" size="sm">
                  <LogOut className="mr-1.5 h-3.5 w-3.5" />
                  Dil
                </Button>
              </form>
            ) : (
              <Link
                href="/login"
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold"
                )}
              >
                <LogIn className="mr-1.5 h-3.5 w-3.5" />
                Hyr
              </Link>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-3 pt-2">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-border/60 bg-background/40 p-3 text-center">
              <Sparkles className="mx-auto h-4 w-4 text-emerald-600 dark:text-emerald-400 mb-1" />
              <div className="text-lg font-extrabold">{totalXp}</div>
              <div className="text-[11px] text-muted-foreground">XP totale</div>
            </div>

            <div className="rounded-xl border border-border/60 bg-background/40 p-3 text-center">
              <Flame className="mx-auto h-4 w-4 text-amber-600 dark:text-amber-400 mb-1" />
              <div className="text-lg font-extrabold">{streakCurrent}</div>
              <div className="text-[11px] text-muted-foreground">
                Streak (rekord {streakLongest})
              </div>
            </div>

            <div className="rounded-xl border border-border/60 bg-background/40 p-3 text-center">
              <CheckCircle2 className="mx-auto h-4 w-4 text-sky-600 dark:text-sky-400 mb-1" />
              <div className="text-lg font-extrabold">
                {completedCount}/{totalLessons}
              </div>
              <div className="text-[11px] text-muted-foreground">Mësime</div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="rounded-xl border border-border/60 bg-background/40 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
                  <Target className="h-3.5 w-3.5" />
                  Qëllimi ditor sot
                </span>
                <span className="font-bold">
                  {todayXp} / {dailyGoalXp} XP
                </span>
              </div>
              <Progress value={dailyGoalPercent} className="h-2" />
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {levelMasterySpecs.map((lvl) => {
                const lvlCompletedLessons = lvl.lessonIds.filter(
                  (id) => getLessonBestScore(id) !== undefined
                ).length;
                const lvlCompletedUnits = lvl.checkpoints.filter((spec) => {
                  const sc = getLessonBestScore(spec.checkpointId);
                  return sc !== undefined && sc >= spec.minScore;
                }).length;
                const lvlPct =
                  lvl.totalLessons > 0
                    ? Math.round((lvlCompletedLessons / lvl.totalLessons) * 100)
                    : 0;
                const examEntry = serverProfile
                  ? serverProfile.examResults?.[lvl.code]
                  : guest.examResults[lvl.code];

                return (
                  <div
                    key={lvl.code}
                    className="rounded-xl border border-border/60 bg-background/40 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 font-semibold",
                          lvl.code === "C2"
                            ? "text-indigo-700 dark:text-indigo-400"
                            : lvl.code === "C1"
                              ? "text-rose-700 dark:text-rose-400"
                              : lvl.code === "B2"
                                ? "text-amber-700 dark:text-amber-400"
                                : lvl.code === "B1"
                                  ? "text-violet-700 dark:text-violet-400"
                                  : lvl.code === "A2"
                                    ? "text-sky-700 dark:text-sky-400"
                                    : "text-emerald-700 dark:text-emerald-400"
                        )}
                      >
                        <Trophy className="h-3.5 w-3.5" />
                        Zotërimi {lvl.code} ({lvlPct}%)
                      </span>
                      <span className="font-bold">
                        {lvlCompletedUnits} / {lvl.totalUnits} njësi
                      </span>
                    </div>
                    <Progress value={lvlPct} className="h-2" />
                    <div className="flex items-center justify-between pt-0.5 text-[11px]">
                      {examEntry?.passed ? (
                        <Link
                          href={`/exams/${lvl.code}`}
                          className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                        >
                          Provimi: Kaloi {Math.round(examEntry.bestScore * 100)}%
                        </Link>
                      ) : examEntry ? (
                        <Link
                          href={`/exams/${lvl.code}`}
                          className="font-semibold text-amber-700 dark:text-amber-400 hover:underline"
                        >
                          Provimi: {Math.round(examEntry.bestScore * 100)}% • Riprovo
                        </Link>
                      ) : (
                        <Link
                          href={`/exams/${lvl.code}`}
                          className="font-semibold text-muted-foreground hover:text-foreground hover:underline"
                        >
                          Bëj Provimin {lvl.code} →
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border/60 bg-background/40 px-3 py-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              Ngrirje streak-u në dispozicion
            </span>
            <span className="font-bold text-foreground">{streakFreezes}</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-950/20 px-3 py-2.5">
            <div className="flex items-center gap-2">
              <Badge className="bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950 font-bold">
                Niveli CEFR: {currentLevel}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {guest.placementResult || serverProfile
                  ? "Vlerësuar nga kursi / testi"
                  : "Fillestar A1"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/leagues"
                className={cn(
                  buttonVariants({ size: "sm", variant: "outline" }),
                  "text-xs font-semibold"
                )}
              >
                Liga Javore
              </Link>
              <Link
                href="/exams"
                className={cn(
                  buttonVariants({ size: "sm", variant: "outline" }),
                  "text-xs font-semibold"
                )}
              >
                Provimet Finale
              </Link>
              <Link
                href="/placement"
                className={cn(
                  buttonVariants({ size: "sm", variant: "outline" }),
                  "text-xs font-semibold"
                )}
              >
                Bëj Testin e Nivelit
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Daily Quests */}
      <Card className="border-border/70">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Target className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            Sfida ditore
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {dailyQuests.map((q) => {
            const done = q.current >= q.target;
            const pct = Math.min(100, Math.round((q.current / q.target) * 100));
            return (
              <div key={q.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span
                    className={cn(
                      "font-semibold",
                      done && "text-emerald-700 dark:text-emerald-400"
                    )}
                  >
                    {done ? "✓ " : ""}
                    {q.titleSq}
                  </span>
                  <span className="text-muted-foreground font-semibold">
                    {q.current}/{q.target} • +{q.xpReward} XP
                  </span>
                </div>
                <Progress value={pct} className="h-1.5" />
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Achievements */}
      <Card className="border-border/70">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Award className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Arritjet
            </CardTitle>
            <span className="text-xs font-semibold text-muted-foreground">
              {unlockedSlugs.size} / {ACHIEVEMENT_DEFS.length}
            </span>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {ACHIEVEMENT_DEFS.map((ach) => {
            const unlocked = unlockedSlugs.has(ach.slug);
            const Icon = badgeIconMap[ach.icon] ?? Award;
            return (
              <div
                key={ach.id}
                className={cn(
                  "rounded-xl border p-3 flex items-start gap-2.5",
                  unlocked
                    ? "border-emerald-500/45 bg-emerald-50/60 dark:bg-emerald-950/25"
                    : "border-border/60 bg-background/40 opacity-70"
                )}
              >
                <div
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                    unlocked
                      ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {unlocked ? (
                    <Icon className="h-4 w-4" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold leading-snug">
                    {ach.titleSq}
                  </p>
                  <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                    {ach.descriptionSq}
                  </p>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card className="border-border/70">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Preferencat e mësimit
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Tema e pamjes</span>
            <ThemeToggle />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Theksi i anglishtes</span>
            <div className="flex gap-1.5">
              {(["US", "UK"] as const).map((acc) => (
                <button
                  key={acc}
                  type="button"
                  disabled={isPending}
                  onClick={() => applyPrefsUpdate({ accentPref: acc })}
                  className={cn(
                    "rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors",
                    accentPref === acc
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                      : "border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  {acc === "US" ? "EN · US" : "EN · UK"}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-muted-foreground">Koha ditore e studimit</span>
            <div className="flex flex-wrap gap-1.5">
              {ALLOWED_DAILY_MINUTES.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  disabled={isPending}
                  onClick={() => applyPrefsUpdate({ dailyMinutes: mins })}
                  className={cn(
                    "rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors",
                    dailyMinutes === mins
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                      : "border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  {mins} min
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-muted-foreground">Qëllimi ditor (XP)</span>
            <div className="flex flex-wrap gap-1.5">
              {dailyGoalOptions.map((xp) => (
                <button
                  key={xp}
                  type="button"
                  disabled={isPending}
                  onClick={() => applyPrefsUpdate({ dailyGoalXp: xp })}
                  className={cn(
                    "rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors",
                    dailyGoalXp === xp
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                      : "border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  {xp} XP
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-muted-foreground">Qëllimi kryesor</span>
            <div className="flex flex-wrap gap-1.5">
              {(["work", "travel", "study", "diaspora"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  disabled={isPending}
                  onClick={() => applyPrefsUpdate({ goal: g })}
                  className={cn(
                    "rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors",
                    goal === g
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                      : "border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  {goalLabels[g]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Dialekti amtar</span>
            <div className="flex gap-1.5">
              {(["tosk", "geg"] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={isPending}
                  onClick={() => applyPrefsUpdate({ nativeDialect: d })}
                  className={cn(
                    "rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors",
                    dialect === d
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                      : "border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  {d === "geg" ? "Gegë" : "Toskë"}
                </button>
              ))}
            </div>
          </div>

          {saveNotice && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {saveNotice}
            </p>
          )}

          {!isAuth && (
            <Link
              href="/login"
              className={cn(
                buttonVariants({ variant: "outline" }),
                "w-full font-semibold"
              )}
            >
              Krijo llogari për ta ruajtur progresin në cloud
            </Link>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
