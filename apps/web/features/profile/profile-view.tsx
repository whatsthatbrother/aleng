"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Flame,
  LogIn,
  LogOut,
  Settings2,
  Shield,
  Sparkles,
  Target,
  Trophy,
  User,
} from "lucide-react";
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

export interface ProfileSummary {
  displayName: string;
  email?: string;
  nativeDialect: "geg" | "tosk";
  goal: "work" | "travel" | "study" | "diaspora";
  accentPref: AccentPref;
  dailyGoalXp: number;
  totalXp: number;
  todayXp: number;
  streakCurrent: number;
  streakLongest: number;
  streakFreezes: number;
  completedLessonsCount: number;
  completedUnitsCount: number;
}

export interface CheckpointSpec {
  unitId: string;
  checkpointId: string;
  minScore: number;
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
  totalUnits,
  totalLessons,
  checkpointSpecs,
}: {
  serverProfile: ProfileSummary | null;
  todayIso: string;
  totalUnits: number;
  totalLessons: number;
  checkpointSpecs: CheckpointSpec[];
}) {
  const guest = useGuestState();
  const [isPending, startTransition] = useTransition();
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const isAuth = Boolean(serverProfile);
  const displayName = serverProfile?.displayName ?? guest.displayName;
  const accentPref = serverProfile?.accentPref ?? guest.accentPref;
  const dailyGoalXp = serverProfile?.dailyGoalXp ?? guest.dailyGoalXp;
  const totalXp = serverProfile?.totalXp ?? guest.totalXp;
  const todayXp = serverProfile
    ? serverProfile.todayXp
    : getTodayGuestXp(guest, todayIso);
  const streakCurrent = serverProfile?.streakCurrent ?? guest.streak.current;
  const streakLongest = serverProfile?.streakLongest ?? guest.streak.longest;
  const streakFreezes = serverProfile?.streakFreezes ?? guest.streak.freezes;

  const completedCount = serverProfile
    ? serverProfile.completedLessonsCount
    : Object.keys(guest.completedLessons).length;
  const completedUnitsCount = serverProfile
    ? serverProfile.completedUnitsCount
    : checkpointSpecs.filter((spec) => {
        const entry = guest.completedLessons[spec.checkpointId];
        return entry !== undefined && entry.bestScore >= spec.minScore;
      }).length;

  const goal = serverProfile?.goal ?? guest.goal;
  const dialect = serverProfile?.nativeDialect ?? guest.nativeDialect;

  const dailyGoalPercent = Math.min(
    100,
    Math.round((todayXp / Math.max(1, dailyGoalXp)) * 100)
  );
  const masteryPercent =
    totalLessons > 0
      ? Math.round((completedCount / totalLessons) * 100)
      : 0;

  const applyPrefsUpdate = (patch: {
    accentPref?: AccentPref;
    dailyGoalXp?: number;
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

          <div className="grid gap-2.5 sm:grid-cols-2">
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

            <div className="rounded-xl border border-border/60 bg-background/40 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                  <Trophy className="h-3.5 w-3.5" />
                  Zotërimi A1 ({masteryPercent}%)
                </span>
                <span className="font-bold">
                  {completedUnitsCount} / {totalUnits} njësi
                </span>
              </div>
              <Progress value={masteryPercent} className="h-2" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border/60 bg-background/40 px-3 py-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              Ngrirje streak-u në dispozicion
            </span>
            <span className="font-bold text-foreground">{streakFreezes}</span>
          </div>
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
