import { getUnitsForLevel } from "@aleng/content";
import { DEFAULT_UNIT_UNLOCK_SCORE } from "@aleng/core";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  ProfileView,
  type CheckpointSpec,
  type PracticeCounts,
  type ProfileSummary,
} from "@/features/profile/profile-view";

export default async function ProfilePage() {
  const unitsWithLessons = getUnitsForLevel("A1");
  const totalLessons = unitsWithLessons.reduce(
    (sum, u) => sum + u.lessons.length,
    0
  );
  const checkpointSpecs: CheckpointSpec[] = unitsWithLessons.map((u) => ({
    unitId: u.unit.id,
    checkpointId: u.lessons.find((l) => l.type === "checkpoint")?.id ?? "",
    minScore: u.unit.unlockRule.minCheckpointScore ?? DEFAULT_UNIT_UNLOCK_SCORE,
  }));

  const todayIso = new Date().toISOString().slice(0, 10);
  let serverProfile: ProfileSummary | null = null;

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;

    if (userId) {
      const [
        { data: profile },
        { data: streak },
        { data: xpRows },
        { data: lessonProgressRows },
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select(
            "display_name, native_dialect, goal, accent_pref, daily_goal_xp, current_level"
          )
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("streaks")
          .select("current, longest, freezes")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("xp_events")
          .select("amount, created_at, source")
          .eq("user_id", userId),
        supabase
          .from("user_lesson_progress")
          .select("lesson_id, best_score")
          .eq("user_id", userId)
          .eq("status", "completed"),
      ]);

      const totalXp = (xpRows ?? []).reduce(
        (sum, r) => sum + (typeof r.amount === "number" ? r.amount : 0),
        0
      );
      const todayXp = (xpRows ?? []).reduce((sum, r) => {
        if (
          typeof r.created_at === "string" &&
          r.created_at.startsWith(todayIso) &&
          typeof r.amount === "number"
        ) {
          return sum + r.amount;
        }
        return sum;
      }, 0);

      const readingIds = new Set<string>();
      const dialogueIds = new Set<string>();
      const pronIds = new Set<string>();
      const writingOrSpeakingIds = new Set<string>();
      let todayActivities = 0;

      for (const r of xpRows ?? []) {
        const src = typeof r.source === "string" ? r.source : "";
        if (
          typeof r.created_at === "string" &&
          r.created_at.startsWith(todayIso) &&
          (src.startsWith("lesson:") || src.startsWith("practice:"))
        ) {
          todayActivities += 1;
        }
        if (src.startsWith("practice:reading:")) readingIds.add(src);
        else if (src.startsWith("practice:dialogue:")) dialogueIds.add(src);
        else if (src.startsWith("practice:pron:")) pronIds.add(src);
        else if (
          src.startsWith("practice:writing:") ||
          src.startsWith("practice:speaking:")
        ) {
          writingOrSpeakingIds.add(src);
        }
      }

      const practiceCounts: PracticeCounts = {
        readingsDone: readingIds.size,
        dialoguesDone: dialogueIds.size,
        pronDone: pronIds.size,
        writingOrSpeakingDone: writingOrSpeakingIds.size,
        todayActivities,
      };

      const scoreByLesson = new Map<string, number>();
      for (const row of lessonProgressRows ?? []) {
        scoreByLesson.set(row.lesson_id, row.best_score);
      }

      const completedUnitsCount = checkpointSpecs.filter((spec) => {
        const sc = scoreByLesson.get(spec.checkpointId);
        return sc !== undefined && sc >= spec.minScore;
      }).length;

      const email =
        typeof claimsData.claims.email === "string"
          ? claimsData.claims.email
          : undefined;

      const currentLevel =
        profile?.current_level === "A2" ||
        profile?.current_level === "B1" ||
        profile?.current_level === "B2" ||
        profile?.current_level === "C1" ||
        profile?.current_level === "C2"
          ? profile.current_level
          : "A1";

      serverProfile = {
        displayName:
          profile?.display_name ?? email?.split("@")[0] ?? "Nxënës",
        email,
        nativeDialect: profile?.native_dialect === "geg" ? "geg" : "tosk",
        goal:
          profile?.goal === "travel" ||
          profile?.goal === "study" ||
          profile?.goal === "diaspora"
            ? profile.goal
            : "work",
        accentPref: profile?.accent_pref === "UK" ? "UK" : "US",
        dailyGoalXp: profile?.daily_goal_xp ?? 20,
        currentLevel,
        totalXp,
        todayXp,
        streakCurrent: streak?.current ?? 0,
        streakLongest: streak?.longest ?? 0,
        streakFreezes: streak?.freezes ?? 0,
        completedLessonsCount: scoreByLesson.size,
        completedUnitsCount,
        practiceCounts,
      };
    }
  }

  return (
    <ProfileView
      serverProfile={serverProfile}
      todayIso={todayIso}
      totalUnits={unitsWithLessons.length}
      totalLessons={totalLessons}
      checkpointSpecs={checkpointSpecs}
    />
  );
}
