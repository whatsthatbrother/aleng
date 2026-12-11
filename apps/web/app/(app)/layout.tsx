import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AppShell, type AppShellUser } from "@/components/app-shell";
import { getServerAuthClaims } from "@/lib/supabase/server";

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let initialUser: AppShellUser | null = null;

  const { supabase, claims, userId } = await getServerAuthClaims();
  if (supabase) {
    if (!userId) {
      const reqHeaders = await headers();
      const pathname = reqHeaders.get("x-aleng-pathname") ?? "";
      const isPublicLibrary =
        pathname === "/library" || pathname.startsWith("/library/");
      if (!isPublicLibrary) {
        redirect("/login");
      }
    }

    if (userId) {
      const nowIso = new Date().toISOString();
      const [
        { data: profile },
        { data: streak },
        { data: xpRows },
        { count: dueCount },
        { data: mistakeRows },
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("display_name, daily_goal_xp")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("streaks")
          .select("current")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("xp_events")
          .select("amount, created_at")
          .eq("user_id", userId),
        supabase
          .from("srs_cards")
          .select("*", { count: "exact", head: true })
          .eq("user_id", userId)
          .lte("due", nowIso),
        supabase
          .from("mistakes")
          .select("exercise_id")
          .eq("user_id", userId)
          .eq("resolved", false),
      ]);

      const todayIso = nowIso.slice(0, 10);
      const totalXp = (xpRows ?? []).reduce(
        (sum, row) => sum + (typeof row.amount === "number" ? row.amount : 0),
        0
      );
      const todayXp = (xpRows ?? []).reduce((sum, row) => {
        if (
          typeof row.created_at === "string" &&
          row.created_at.startsWith(todayIso) &&
          typeof row.amount === "number"
        ) {
          return sum + row.amount;
        }
        return sum;
      }, 0);

      const uniqueMistakes = new Set(
        (mistakeRows ?? []).map((m) => m.exercise_id)
      ).size;

      const fallbackName =
        typeof claims?.email === "string"
          ? claims.email.split("@")[0] || "Nxënës"
          : "Nxënës";

      initialUser = {
        id: userId,
        displayName: profile?.display_name ?? fallbackName,
        dailyGoalXp: profile?.daily_goal_xp ?? 20,
        totalXp,
        todayXp,
        streakCurrent: streak?.current ?? 0,
        reviewBadgeCount: (dueCount ?? 0) + uniqueMistakes,
      };
    }
  }

  return (
    <AppShell initialUser={initialUser} initialNowIso={new Date().toISOString()}>
      {children}
    </AppShell>
  );
}
