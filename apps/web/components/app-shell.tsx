"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import {
  BookMarked,
  Compass,
  Flame,
  LogIn,
  LogOut,
  Map,
  Mic,
  RotateCcw,
  Sparkles,
  User,
} from "lucide-react";
import { getTodayGuestXp, useGuestState } from "@/lib/progress/guest-store";
import { signOutAction } from "@/features/auth/actions";
import { ThemeToggle } from "@/components/theme-toggle";
import { AiVoiceToggle } from "@/components/ai-voice-toggle";
import { buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export interface AppShellUser {
  id: string;
  displayName: string;
  dailyGoalXp: number;
  totalXp: number;
  todayXp: number;
  streakCurrent: number;
  reviewBadgeCount: number;
}

const navItems: Array<{
  href: string;
  label: string;
  shortLabel?: string;
  icon: typeof Map;
}> = [
  { href: "/learn", label: "Mëso", icon: Map },
  { href: "/review", label: "Përsërit", icon: RotateCcw },
  { href: "/practice", label: "Praktiko", icon: Mic },
  { href: "/library", label: "Biblioteka", icon: BookMarked },
  {
    href: "/resources",
    label: "Burime & Media",
    shortLabel: "Burime",
    icon: Compass,
  },
  { href: "/profile", label: "Profili", icon: User },
];

export function AppShell({
  children,
  initialUser = null,
  initialNowIso,
}: {
  children: React.ReactNode;
  initialUser?: AppShellUser | null;
  initialNowIso?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const guest = useGuestState();
  const prefetchedRef = useRef<Set<string>>(new Set());
  const [pendingNav, setPendingNav] = useState<{
    href: string;
    fromPathname: string;
  } | null>(null);

  const activePath =
    pendingNav && pendingNav.fromPathname === pathname
      ? pendingNav.href
      : pathname;

  const prefetchRoute = useCallback(
    (href: string) => {
      if (prefetchedRef.current.has(href)) return;
      prefetchedRef.current.add(href);
      router.prefetch(href);
    },
    [router]
  );

  const totalXp = initialUser ? initialUser.totalXp : guest.totalXp;
  const streakCurrent = initialUser
    ? initialUser.streakCurrent
    : guest.streak.current;
  const dailyGoalXp = initialUser
    ? initialUser.dailyGoalXp
    : guest.dailyGoalXp;
  const todayIso = initialNowIso ? initialNowIso.slice(0, 10) : "";
  const todayXp = initialUser
    ? initialUser.todayXp
    : getTodayGuestXp(guest, todayIso);
  const dailyPercent = Math.min(
    100,
    Math.round((todayXp / Math.max(1, dailyGoalXp)) * 100)
  );

  const nowMs = initialNowIso ? new Date(initialNowIso).getTime() : 0;
  const guestDueCount =
    nowMs === 0
      ? 0
      : Object.values(guest.srsCards).filter(
          (c) => new Date(c.due).getTime() <= nowMs
        ).length;
  const guestMistakeCount = new Set(
    guest.mistakes.filter((m) => !m.resolved).map((m) => m.exerciseId)
  ).size;
  const reviewBadgeCount = initialUser
    ? initialUser.reviewBadgeCount
    : guestDueCount + guestMistakeCount;

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden print:hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-border/70 bg-card/60 backdrop-blur-sm">
        <div className="flex h-16 items-center justify-between px-6 border-b border-border/60">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 font-bold text-white dark:bg-emerald-500 dark:text-zinc-950 shadow-sm">
              AE
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight block leading-none">
                AlEng
              </span>
              <span className="text-[11px] text-muted-foreground">
                Anglisht A1 → C2
              </span>
            </div>
          </Link>
          <ThemeToggle className="h-8 w-8 rounded-lg" />
        </div>

        <nav className="flex-1 space-y-1.5 p-4" aria-label="Navigimi kryesor">
          {navItems.map((item) => {
            const Icon = item.icon;
            const currentPath = activePath;
            const active =
              currentPath === item.href ||
              currentPath.startsWith(`${item.href}/`);
            const showBadge =
              item.href === "/review" && reviewBadgeCount > 0;

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                onMouseEnter={() => prefetchRoute(item.href)}
                onFocus={() => prefetchRoute(item.href)}
                onTouchStart={() => prefetchRoute(item.href)}
                onClick={() => {
                  if (pathname !== item.href) {
                    setPendingNav({ href: item.href, fromPathname: pathname });
                  }
                }}
                className={cn(
                  "flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
                  active
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-5 w-5" />
                  <span>{item.label}</span>
                </span>
                {showBadge && (
                  <span className="rounded-full bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950 px-2 py-0.5 text-[10px] font-bold">
                    {reviewBadgeCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border/60 space-y-3">
          <AiVoiceToggle />
          <div className="rounded-xl border border-border/70 bg-background/60 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-semibold">
                <Flame className="h-4 w-4" />
                {streakCurrent} ditë streak
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                <Sparkles className="h-3.5 w-3.5" />
                {totalXp} XP
              </span>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Qëllimi ditor</span>
                <span className="font-semibold text-foreground">
                  {todayXp} / {dailyGoalXp} XP
                </span>
              </div>
              <Progress value={dailyPercent} className="h-1.5" />
            </div>
          </div>

          {initialUser ? (
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="truncate text-xs font-semibold text-foreground">
                {initialUser.displayName}
              </span>
              <form action={signOutAction}>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Dil
                </button>
              </form>
            </div>
          ) : (
            <Link
              href="/login"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "w-full justify-center gap-1.5 font-semibold"
              )}
            >
              <LogIn className="h-3.5 w-3.5" />
              Hyr / Regjistrohu
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col md:pl-64 print:pl-0">
        {/* Mobile Header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-border/60 bg-background/85 px-3 sm:px-4 backdrop-blur-md md:hidden print:hidden">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 font-bold text-white dark:bg-emerald-500 dark:text-zinc-950 text-sm">
              AE
            </div>
            <span className="font-bold tracking-tight hidden min-[375px]:inline">AlEng</span>
          </Link>

          <div className="flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-semibold shrink-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 sm:px-2.5 sm:py-1 text-amber-600 dark:text-amber-400">
              <Flame className="h-3.5 w-3.5" />
              {streakCurrent}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 sm:px-2.5 sm:py-1 text-emerald-700 dark:text-emerald-400">
              <Sparkles className="h-3.5 w-3.5" />
              {totalXp} XP
            </span>
            <AiVoiceToggle compact />
            <ThemeToggle className="h-8 w-8 rounded-full shrink-0" />
            {!initialUser && (
              <Link
                href="/login"
                className="inline-flex items-center gap-1 rounded-full border border-border/70 px-2.5 py-1 text-foreground hover:border-emerald-500/50"
              >
                <LogIn className="h-3 w-3" />
                Hyr
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 min-w-0 pb-24 md:pb-10">
          <div className="mx-auto w-full max-w-2xl px-3 sm:px-4 py-5 sm:py-6">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Tab Navigation */}
      <nav
        aria-label="Navigimi në mobile"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-background/95 backdrop-blur-md md:hidden print:hidden"
      >
        <div className="grid grid-cols-6 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const currentPath = activePath;
            const active =
              currentPath === item.href ||
              currentPath.startsWith(`${item.href}/`);
            const showBadge =
              item.href === "/review" && reviewBadgeCount > 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                onTouchStart={() => prefetchRoute(item.href)}
                onMouseEnter={() => prefetchRoute(item.href)}
                onClick={() => {
                  if (pathname !== item.href) {
                    setPendingNav({ href: item.href, fromPathname: pathname });
                  }
                }}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors",
                  active
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-muted-foreground"
                )}
              >
                <div className="relative">
                  <Icon className={cn("h-5 w-5", active && "scale-110")} />
                  {showBadge && (
                    <span className="absolute -top-1.5 -right-2.5 rounded-full bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950 px-1.5 text-[9px] font-bold leading-4">
                      {reviewBadgeCount}
                    </span>
                  )}
                </div>
                <span className="truncate max-w-full px-0.5">
                  {item.shortLabel ?? item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
