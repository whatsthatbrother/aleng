import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  ProfileView,
  type ProfileSummary,
} from "@/features/profile/profile-view";

export default async function ProfilePage() {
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
        { count: completedCount },
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select(
            "display_name, native_dialect, goal, accent_pref, daily_goal_xp"
          )
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("streaks")
          .select("current, longest")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase.from("xp_events").select("amount").eq("user_id", userId),
        supabase
          .from("user_lesson_progress")
          .select("*", { count: "exact", head: true })
          .eq("user_id", userId)
          .eq("status", "completed"),
      ]);

      const totalXp = (xpRows ?? []).reduce(
        (sum, r) => sum + (typeof r.amount === "number" ? r.amount : 0),
        0
      );

      const email =
        typeof claimsData.claims.email === "string"
          ? claimsData.claims.email
          : undefined;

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
        totalXp,
        streakCurrent: streak?.current ?? 0,
        streakLongest: streak?.longest ?? 0,
        completedLessonsCount: completedCount ?? 0,
      };
    }
  }

  return <ProfileView serverProfile={serverProfile} />;
}
