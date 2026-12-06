import { getDictations } from "@aleng/content";
import { DictationStudio } from "@/features/practice/dictation-studio";
import type { AccentPref } from "@/lib/progress/guest-store";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function DictationPracticePage() {
  const dictations = getDictations();
  const now = new Date();
  const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 0));
  const dayOfYear = Math.floor(
    (now.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24)
  );
  const dailyIndex =
    dictations.length > 0 ? dayOfYear % dictations.length : 0;

  let isAuthenticated = false;
  let initialAccent: AccentPref | undefined;
  const serverSavedPhraseIds: string[] = [];

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;
    if (userId) {
      isAuthenticated = true;
      const [{ data: profile }, { data: cards }] = await Promise.all([
        supabase
          .from("profiles")
          .select("accent_pref")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("srs_cards")
          .select("item_id")
          .eq("user_id", userId)
          .eq("item_type", "phrase"),
      ]);
      if (profile?.accent_pref === "US" || profile?.accent_pref === "UK") {
        initialAccent = profile.accent_pref;
      }
      for (const c of cards ?? []) {
        serverSavedPhraseIds.push(c.item_id);
      }
    }
  }

  return (
    <DictationStudio
      dictations={dictations}
      dailyIndex={dailyIndex}
      isAuthenticated={isAuthenticated}
      initialAccent={initialAccent}
      serverSavedPhraseIds={serverSavedPhraseIds}
    />
  );
}
