import { getLevel, getUnitsForLevel } from "@aleng/content";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { UnitPathMap } from "@/features/path/unit-path-map";

export default async function LearnPage() {
  const levelA1 = getLevel("A1");
  const unitsWithLessons = getUnitsForLevel("A1");
  const todayIso = new Date().toISOString().slice(0, 10);

  let isAuthenticated = false;
  const serverCompletedLessons: Record<string, { bestScore: number }> = {};
  let serverTodayXp = 0;
  let serverDailyGoalXp = 20;

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;

    if (userId) {
      isAuthenticated = true;
      const [{ data: progressRows }, { data: profile }, { data: todayXpRows }] =
        await Promise.all([
          supabase
            .from("user_lesson_progress")
            .select("lesson_id, best_score, status")
            .eq("user_id", userId)
            .eq("status", "completed"),
          supabase
            .from("profiles")
            .select("daily_goal_xp")
            .eq("user_id", userId)
            .maybeSingle(),
          supabase
            .from("xp_events")
            .select("amount")
            .eq("user_id", userId)
            .gte("created_at", `${todayIso}T00:00:00.000Z`),
        ]);

      for (const row of progressRows ?? []) {
        serverCompletedLessons[row.lesson_id] = {
          bestScore: row.best_score,
        };
      }
      if (profile?.daily_goal_xp) {
        serverDailyGoalXp = profile.daily_goal_xp;
      }
      serverTodayXp = (todayXpRows ?? []).reduce(
        (sum, r) => sum + (r.amount ?? 0),
        0
      );
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Rruga e Mësimit</h1>
        <p className="text-sm text-muted-foreground">
          Ndjek hapat me radhë: çdo njësi e re hapet kur kalon Checkpoint-in
          paraprak me të paktën 80%.
        </p>
      </div>

      <UnitPathMap
        level={levelA1}
        unitsWithLessons={unitsWithLessons}
        todayIso={todayIso}
        isAuthenticated={isAuthenticated}
        serverCompletedLessons={serverCompletedLessons}
        serverTodayXp={serverTodayXp}
        serverDailyGoalXp={serverDailyGoalXp}
      />
    </div>
  );
}
