import { getSrsCatalog, type SrsCatalog } from "@aleng/content";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { AccentPref } from "@/lib/progress/guest-store";
import { ReviewHub } from "@/features/review/review-hub";
import type { MistakeRecord, SrsCardRecord } from "@/features/review/types";

export default async function ReviewPage() {
  const initialNowIso = new Date().toISOString();

  let isAuthenticated = false;
  let initialAccent: AccentPref | undefined;
  let serverCards: SrsCardRecord[] = [];
  let serverMistakes: MistakeRecord[] = [];

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;

    if (userId) {
      isAuthenticated = true;

      const [{ data: profile }, { data: cardRows }, { data: mistakeRows }] =
        await Promise.all([
          supabase
            .from("profiles")
            .select("accent_pref")
            .eq("user_id", userId)
            .maybeSingle(),
          supabase
            .from("srs_cards")
            .select("*")
            .eq("user_id", userId)
            .order("due", { ascending: true }),
          supabase
            .from("mistakes")
            .select("id, exercise_id, error_tag, created_at, resolved")
            .eq("user_id", userId)
            .eq("resolved", false)
            .order("created_at", { ascending: false }),
        ]);

      if (profile?.accent_pref === "US" || profile?.accent_pref === "UK") {
        initialAccent = profile.accent_pref;
      }

      serverCards = (cardRows ?? []).map((row) => ({
        id: row.id,
        itemType: row.item_type === "phrase" ? "phrase" : "vocab",
        itemId: row.item_id,
        due: row.due,
        stability: row.stability,
        difficulty: row.difficulty,
        elapsedDays: row.elapsed_days,
        scheduledDays: row.scheduled_days,
        learningSteps:
          typeof row.learning_steps === "number" ? row.learning_steps : 0,
        reps: row.reps,
        lapses: row.lapses,
        state: row.state,
        lastReview: row.last_review,
      }));

      serverMistakes = (mistakeRows ?? []).map((row) => ({
        id: row.id,
        exerciseId: row.exercise_id,
        errorTag: row.error_tag,
        createdAt: row.created_at,
        resolved: row.resolved,
      }));
    }
  }

  const fullCatalog = getSrsCatalog();
  const scopedCatalog: SrsCatalog = {
    vocabById: {},
    phrasesById: {},
    exercisesById: {},
  };
  for (const card of serverCards) {
    if (card.itemType === "vocab") {
      const v = fullCatalog.vocabById[card.itemId];
      if (v) scopedCatalog.vocabById[card.itemId] = v;
    } else {
      const p = fullCatalog.phrasesById[card.itemId];
      if (p) scopedCatalog.phrasesById[card.itemId] = p;
    }
  }
  for (const m of serverMistakes) {
    const ex = fullCatalog.exercisesById[m.exerciseId];
    if (ex) scopedCatalog.exercisesById[m.exerciseId] = ex;
  }

  return (
    <ReviewHub
      catalog={scopedCatalog}
      isAuthenticated={isAuthenticated}
      initialAccent={initialAccent}
      initialNowIso={initialNowIso}
      serverCards={serverCards}
      serverMistakes={serverMistakes}
    />
  );
}
