import {
  computeWeeklyLeague,
  getIsoWeekKey,
  getWeekDateRange,
} from "@aleng/core";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { LeagueBoard } from "@/features/leagues/league-board";

export default async function LeaguesPage() {
  const todayIso = new Date().toISOString().slice(0, 10);
  const weekKey = getIsoWeekKey(todayIso);
  const { startIso, endIso } = getWeekDateRange(todayIso);

  let isAuthenticated = false;
  let serverDisplayName = "Nxënës";
  let serverWeeklyXp = 0;

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;

    if (userId) {
      isAuthenticated = true;
      const email =
        typeof claimsData.claims.email === "string"
          ? claimsData.claims.email
          : "nxenes";
      serverDisplayName = email.split("@")[0] || "Nxënës";

      const [{ data: profile }, { data: weekXpRows }] = await Promise.all([
        supabase
          .from("profiles")
          .select("display_name")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("xp_events")
          .select("amount")
          .eq("user_id", userId)
          .gte("created_at", `${startIso}T00:00:00.000Z`)
          .lte("created_at", `${endIso}T23:59:59.999Z`),
      ]);

      if (profile?.display_name) {
        serverDisplayName = profile.display_name;
      }

      serverWeeklyXp = (weekXpRows ?? []).reduce(
        (sum, r) => sum + (typeof r.amount === "number" ? r.amount : 0),
        0
      );

      const summary = computeWeeklyLeague({
        weeklyXp: serverWeeklyXp,
        displayName: serverDisplayName,
        weekKey,
      });

      await supabase.from("league_memberships").upsert(
        {
          user_id: userId,
          league_id: summary.tier.id,
          week: weekKey,
          xp: serverWeeklyXp,
        },
        { onConflict: "user_id,week" }
      );
    }
  }

  return (
    <LeagueBoard
      todayIso={todayIso}
      weekKey={weekKey}
      isAuthenticated={isAuthenticated}
      serverDisplayName={serverDisplayName}
      serverWeeklyXp={serverWeeklyXp}
    />
  );
}
