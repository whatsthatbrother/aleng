import { getCourse, getUnitsForLevel, type CefrLevel } from "@aleng/content";
import {
  DEFAULT_DAILY_MINUTES,
  normalizeDailyMinutes,
  type DailyMinutes,
} from "@aleng/core";
import { getServerAuthClaims } from "@/lib/supabase/server";
import { UnitPathMap } from "@/features/path/unit-path-map";

export default async function LearnPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string }>;
}) {
  const { level: requestedLevel } = await searchParams;
  const course = getCourse();
  const levelsData = course.levels.map((level) => ({
    level,
    unitsWithLessons: getUnitsForLevel(level.code),
  }));
  const todayIso = new Date().toISOString().slice(0, 10);

  let isAuthenticated = false;
  const serverCompletedLessons: Record<string, { bestScore: number }> = {};
  const serverPassedExams: Record<string, boolean> = {};
  let serverTodayXp = 0;
  let serverDailyGoalXp = 20;
  let serverDailyMinutes: DailyMinutes = DEFAULT_DAILY_MINUTES;
  let serverDueSrsCount = 0;
  let serverUnresolvedMistakesCount = 0;
  const serverCompletedDaysByLevel: Record<string, number> = {};
  let profileLevel: string | undefined;

  const { supabase, userId } = await getServerAuthClaims();
  if (supabase && userId) {
      isAuthenticated = true;
      const nowIso = new Date().toISOString();
      const [
        { data: progressRows },
        { data: profile },
        { data: todayXpRows },
        { data: passedExamRows },
        { count: dueSrsCount },
        { count: unresolvedMistakesCount },
        { data: dailyProgressRows },
      ] = await Promise.all([
        supabase
          .from("user_lesson_progress")
          .select("lesson_id, best_score, status")
          .eq("user_id", userId)
          .eq("status", "completed"),
        supabase
          .from("profiles")
          .select("daily_goal_xp, daily_minutes, current_level")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("xp_events")
          .select("amount")
          .eq("user_id", userId)
          .gte("created_at", `${todayIso}T00:00:00.000Z`),
        supabase
          .from("test_attempts")
          .select("test_id")
          .eq("user_id", userId)
          .eq("passed", true)
          .like("test_id", "exam-final-%"),
        supabase
          .from("srs_cards")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
          .lte("due", nowIso),
        supabase
          .from("mistakes")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
          .eq("resolved", false),
        supabase
          .from("user_daily_progress")
          .select("level_code, day_number")
          .eq("user_id", userId),
      ]);

      for (const row of progressRows ?? []) {
        serverCompletedLessons[row.lesson_id] = {
          bestScore: row.best_score,
        };
      }
      for (const row of passedExamRows ?? []) {
        const suffix = row.test_id.replace("exam-final-", "").toUpperCase();
        serverPassedExams[suffix] = true;
      }
      for (const row of dailyProgressRows ?? []) {
        const code = String(row.level_code ?? "");
        if (code) {
          serverCompletedDaysByLevel[code] =
            (serverCompletedDaysByLevel[code] ?? 0) + 1;
        }
      }
      if (profile?.daily_goal_xp) {
        serverDailyGoalXp = profile.daily_goal_xp;
      }
      if (profile?.daily_minutes !== undefined) {
        serverDailyMinutes = normalizeDailyMinutes(profile.daily_minutes);
      }
      if (profile?.current_level) {
        profileLevel = profile.current_level;
      }
      serverDueSrsCount = dueSrsCount ?? 0;
      serverUnresolvedMistakesCount = unresolvedMistakesCount ?? 0;
      serverTodayXp = (todayXpRows ?? []).reduce(
        (sum, r) => sum + (r.amount ?? 0),
        0
      );
    }

  const availableCodes = new Set<string>(levelsData.map((l) => l.level.code));
  const initialLevelCode: CefrLevel =
    requestedLevel && availableCodes.has(requestedLevel)
      ? (requestedLevel as CefrLevel)
      : profileLevel && availableCodes.has(profileLevel)
        ? (profileLevel as CefrLevel)
        : (levelsData[0]?.level.code ?? "A1");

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
        levelsData={levelsData}
        initialLevelCode={initialLevelCode}
        todayIso={todayIso}
        isAuthenticated={isAuthenticated}
        serverCompletedLessons={serverCompletedLessons}
        serverTodayXp={serverTodayXp}
        serverDailyGoalXp={serverDailyGoalXp}
        serverDailyMinutes={serverDailyMinutes}
        serverDueSrsCount={serverDueSrsCount}
        serverUnresolvedMistakesCount={serverUnresolvedMistakesCount}
        serverCompletedDaysByLevel={serverCompletedDaysByLevel}
        serverPassedExams={serverPassedExams}
      />
    </div>
  );
}
