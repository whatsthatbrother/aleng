import { AppShell, type AppShellUser } from "@/components/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let initialUser: AppShellUser | null = null;

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;

    if (userId) {
      const [{ data: profile }, { data: streak }, { data: xpRows }] =
        await Promise.all([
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
            .select("amount")
            .eq("user_id", userId),
        ]);

      const totalXp = (xpRows ?? []).reduce(
        (sum, row) => sum + (typeof row.amount === "number" ? row.amount : 0),
        0
      );

      const fallbackName =
        typeof claimsData.claims.email === "string"
          ? claimsData.claims.email.split("@")[0] || "Nxënës"
          : "Nxënës";

      initialUser = {
        id: userId,
        displayName: profile?.display_name ?? fallbackName,
        dailyGoalXp: profile?.daily_goal_xp ?? 20,
        totalXp,
        streakCurrent: streak?.current ?? 0,
      };
    }
  }

  return <AppShell initialUser={initialUser}>{children}</AppShell>;
}
