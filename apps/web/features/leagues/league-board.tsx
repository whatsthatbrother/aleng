"use client";

import Link from "next/link";
import {
  ArrowRight,
  Crown,
  Flame,
  Medal,
  Shield,
  Sparkles,
  Trophy,
} from "lucide-react";
import {
  LEAGUE_TIERS,
  computeWeeklyLeague,
  getWeekDateRange,
} from "@aleng/core";
import { useGuestState } from "@/lib/progress/guest-store";
import { Badge } from "@/components/ui/badge";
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

interface LeagueBoardProps {
  todayIso: string;
  weekKey: string;
  isAuthenticated: boolean;
  serverDisplayName: string;
  serverWeeklyXp: number;
}

const tierColors: Record<number, string> = {
  1: "border-amber-700/40 bg-amber-50/50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300",
  2: "border-slate-400/50 bg-slate-50/70 dark:bg-slate-900/40 text-slate-700 dark:text-slate-200",
  3: "border-amber-500/50 bg-amber-50/80 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300",
  4: "border-emerald-500/50 bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300",
  5: "border-indigo-500/50 bg-indigo-50/80 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300",
};

export function LeagueBoard({
  todayIso,
  weekKey,
  isAuthenticated,
  serverDisplayName,
  serverWeeklyXp,
}: LeagueBoardProps) {
  const guest = useGuestState();
  const { startIso, endIso } = getWeekDateRange(todayIso);

  const guestWeeklyXp = Object.entries(guest.dailyXpLog).reduce(
    (sum, [dateStr, amount]) => {
      if (dateStr >= startIso && dateStr <= endIso) {
        return sum + amount;
      }
      return sum;
    },
    0
  );

  const weeklyXp = isAuthenticated ? serverWeeklyXp : guestWeeklyXp;
  const displayName = isAuthenticated ? serverDisplayName : guest.displayName;

  const summary = computeWeeklyLeague({
    weeklyXp,
    displayName,
    weekKey,
  });

  return (
    <div className="space-y-5">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">Sfida Javore</h1>
          <Badge variant="outline" className="text-xs font-semibold">
            Rivalë të simuluar
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Grumbullo XP gjatë javës ({startIso} – {endIso}) për t&apos;u ngjitur
          në ligat më të larta. Renditja e mëposhtme përdor rivalë të simuluar
          sipas nivelit tënd për motivim javor (ligat live mes përdoruesve
          vijnë së shpejti).
        </p>
      </div>

      {/* Active Tier Card */}
      <Card className={cn("border", tierColors[summary.tier.tier])}>
        <CardHeader className="pb-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Badge className="bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950 font-bold">
              Java {summary.weekKey}
            </Badge>
            <span className="inline-flex items-center gap-1 text-xs font-bold">
              <Sparkles className="h-3.5 w-3.5" />
              {summary.weeklyXp} XP këtë javë
            </span>
          </div>

          <CardTitle className="text-xl font-extrabold flex items-center gap-2">
            <Trophy className="h-5 w-5" />
            {summary.tier.nameSq}
          </CardTitle>
          <CardDescription className="text-xs text-foreground/80">
            {summary.nextTier
              ? `Edhe ${summary.xpToNextTier} XP këtë javë për t'u ngjitur në ${summary.nextTier.nameSq}.`
              : "Ke arritur ligën më të lartë të AlEng — Liga e Diamantit!"}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3 pt-0">
          <Progress value={summary.progressPercent} className="h-2.5" />

          <div className="flex flex-wrap gap-1.5 pt-1">
            {LEAGUE_TIERS.map((tier) => {
              const active = tier.id === summary.tier.id;
              const unlocked = tier.tier <= summary.tier.tier;
              return (
                <Badge
                  key={tier.id}
                  variant={active ? "default" : "outline"}
                  className={cn(
                    "text-[11px] font-semibold",
                    active &&
                      "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950",
                    !active &&
                      unlocked &&
                      "border-emerald-500/40 text-emerald-700 dark:text-emerald-400"
                  )}
                >
                  {tier.tier}. {tier.nameSq}
                </Badge>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 8-Learner Weekly Leaderboard */}
      <Card className="border-border/80">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Crown className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                Renditja e Javës
              </CardTitle>
              <Badge
                variant="secondary"
                className="text-[11px] bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-semibold"
              >
                Top 3 • Zona e ngjitjes
              </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-2 pt-0">
          {summary.leaderboard.map((row) => (
            <div
              key={row.id}
              className={cn(
                "flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-sm",
                row.isSelf
                  ? "border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/35 font-bold"
                  : row.inPromotionZone
                    ? "border-amber-500/30 bg-amber-50/30 dark:bg-amber-950/10"
                    : "border-border/60 bg-background/50"
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold",
                    row.rank === 1
                      ? "bg-amber-500 text-zinc-950"
                      : row.rank === 2
                        ? "bg-slate-300 text-zinc-900"
                        : row.rank === 3
                          ? "bg-amber-700 text-white"
                          : "bg-muted text-muted-foreground"
                  )}
                >
                  {row.rank <= 3 ? (
                    <Medal className="h-3.5 w-3.5" />
                  ) : (
                    row.rank
                  )}
                </div>

                <span className="truncate">
                  {row.displayName}
                  {row.isSelf && " (Ti)"}
                </span>

                {row.inPromotionZone && (
                  <Shield className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                )}
              </div>

              <span className="inline-flex items-center gap-1 shrink-0 font-mono text-xs font-bold">
                <Flame className="h-3.5 w-3.5 text-amber-500" />
                {row.weeklyXp} XP
              </span>
            </div>
          ))}

          <div className="pt-2">
            <Link
              href="/learn"
              className={cn(
                buttonVariants({ size: "default" }),
                "w-full justify-between bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 font-bold"
              )}
            >
              <span>Fito më shumë XP në Mësime</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
