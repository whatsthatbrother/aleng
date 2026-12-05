"use client";

import Link from "next/link";
import {
  CheckCircle2,
  Flame,
  LogIn,
  LogOut,
  Settings2,
  Sparkles,
  User,
} from "lucide-react";
import {
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import { signOutAction } from "@/features/auth/actions";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface ProfileSummary {
  displayName: string;
  email?: string;
  nativeDialect: "geg" | "tosk";
  goal: "work" | "travel" | "study" | "diaspora";
  accentPref: AccentPref;
  dailyGoalXp: number;
  totalXp: number;
  streakCurrent: number;
  streakLongest: number;
  completedLessonsCount: number;
}

const goalLabels: Record<ProfileSummary["goal"], string> = {
  work: "Punë & Karrierë",
  travel: "Udhëtim",
  study: "Studime",
  diaspora: "Jetë në diasporë",
};

export function ProfileView({
  serverProfile,
}: {
  serverProfile: ProfileSummary | null;
}) {
  const guest = useGuestState();

  const isAuth = Boolean(serverProfile);
  const displayName = serverProfile?.displayName ?? guest.displayName;
  const accentPref = serverProfile?.accentPref ?? guest.accentPref;
  const dailyGoalXp = serverProfile?.dailyGoalXp ?? guest.dailyGoalXp;
  const totalXp = serverProfile?.totalXp ?? guest.totalXp;
  const streakCurrent = serverProfile?.streakCurrent ?? guest.streak.current;
  const streakLongest = serverProfile?.streakLongest ?? guest.streak.longest;
  const completedCount =
    serverProfile?.completedLessonsCount ??
    Object.keys(guest.completedLessons).length;
  const goal = serverProfile?.goal ?? guest.goal;
  const dialect = serverProfile?.nativeDialect ?? guest.nativeDialect;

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

        <CardContent className="grid grid-cols-3 gap-2.5 pt-2">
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
            <div className="text-lg font-extrabold">{completedCount}</div>
            <div className="text-[11px] text-muted-foreground">Mësime</div>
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

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Theksi i anglishtes</span>
            {isAuth ? (
              <span className="font-semibold">
                {accentPref === "US" ? "EN · US" : "EN · UK"}
              </span>
            ) : (
              <div className="flex gap-1.5">
                {(["US", "UK"] as const).map((acc) => (
                  <button
                    key={acc}
                    type="button"
                    onClick={() => saveGuestPrefs({ accentPref: acc })}
                    className={cn(
                      "rounded-lg border px-2.5 py-1 text-xs font-semibold",
                      accentPref === acc
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                        : "border-border text-muted-foreground"
                    )}
                  >
                    {acc === "US" ? "EN · US" : "EN · UK"}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Qëllimi ditor</span>
            <span className="font-semibold">{dailyGoalXp} XP / ditë</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Qëllimi</span>
            <span className="font-semibold">{goalLabels[goal]}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Dialekti</span>
            <span className="font-semibold">
              {dialect === "geg" ? "Gegë" : "Toskë"}
            </span>
          </div>

          {isAuth ? (
            <Link
              href="/onboarding"
              className={cn(
                buttonVariants({ variant: "outline" }),
                "w-full font-semibold"
              )}
            >
              Ndrysho preferencat
            </Link>
          ) : (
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
