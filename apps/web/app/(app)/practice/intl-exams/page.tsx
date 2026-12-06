import { getIntlExamSets } from "@aleng/content";
import { IntlExamPrep } from "@/features/practice/intl-exam-prep";
import type { AccentPref } from "@/lib/progress/guest-store";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function IntlExamsPracticePage() {
  const exams = getIntlExamSets();

  let isAuthenticated = false;
  let initialAccent: AccentPref | undefined;

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;
    if (userId) {
      isAuthenticated = true;
      const { data: profile } = await supabase
        .from("profiles")
        .select("accent_pref")
        .eq("user_id", userId)
        .maybeSingle();
      if (profile?.accent_pref === "US" || profile?.accent_pref === "UK") {
        initialAccent = profile.accent_pref;
      }
    }
  }

  return (
    <IntlExamPrep
      exams={exams}
      isAuthenticated={isAuthenticated}
      initialAccent={initialAccent}
    />
  );
}
