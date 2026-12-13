import { redirect } from "next/navigation";
import { normalizeDailyMinutes, type DailyMinutes } from "@aleng/core";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { OnboardingForm } from "@/features/auth/onboarding-form";
import type {
  AccentPref,
  LearningGoal,
  NativeDialect,
} from "@/lib/progress/guest-store";

export default async function OnboardingPage() {
  const supabase = await createServerSupabaseClient();
  let initialProfile: {
    display_name: string;
    native_dialect: NativeDialect;
    goal: LearningGoal;
    accent_pref: AccentPref;
    daily_goal_xp: number;
    daily_minutes?: number | null;
  } | null = null;

  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (!userId) {
      redirect("/login");
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select(
        "display_name, native_dialect, goal, accent_pref, daily_goal_xp, daily_minutes"
      )
      .eq("user_id", userId)
      .maybeSingle();

    if (profile) {
      initialProfile = profile;
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 bg-background">
      <OnboardingForm
        initialDisplayName={initialProfile?.display_name ?? ""}
        initialDialect={initialProfile?.native_dialect ?? "tosk"}
        initialGoal={initialProfile?.goal ?? "work"}
        initialAccent={initialProfile?.accent_pref ?? "US"}
        initialDailyXp={initialProfile?.daily_goal_xp ?? 30}
        initialDailyMinutes={
          normalizeDailyMinutes(initialProfile?.daily_minutes) as DailyMinutes
        }
      />
    </div>
  );
}
