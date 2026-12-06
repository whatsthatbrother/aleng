import {
  getAllGrammarTopics,
  getCuratedResources,
  getIdioms,
  getIrregularVerbs,
  getLibraryVocab,
  getPhrasalVerbs,
  getStudyGuides,
  getTechJargon,
} from "@aleng/content";
import { EnglishLibrary } from "@/features/library/english-library";
import type { AccentPref } from "@/lib/progress/guest-store";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function LibraryPage() {
  const vocab = getLibraryVocab();
  const irregularVerbs = getIrregularVerbs();
  const phrasalVerbs = getPhrasalVerbs();
  const idioms = getIdioms();
  const grammarTopics = getAllGrammarTopics();
  const techJargon = getTechJargon();
  const resources = getCuratedResources();
  const studyGuides = getStudyGuides();

  let isAuthenticated = false;
  let initialAccent: AccentPref | undefined;
  const serverSavedItems: Array<{ itemType: "vocab" | "phrase"; itemId: string }> =
    [];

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
          .select("item_type, item_id")
          .eq("user_id", userId),
      ]);

      if (profile?.accent_pref === "US" || profile?.accent_pref === "UK") {
        initialAccent = profile.accent_pref;
      }
      for (const c of cards ?? []) {
        if (c.item_type === "vocab" || c.item_type === "phrase") {
          serverSavedItems.push({ itemType: c.item_type, itemId: c.item_id });
        }
      }
    }
  }

  return (
    <EnglishLibrary
      vocab={vocab}
      irregularVerbs={irregularVerbs}
      phrasalVerbs={phrasalVerbs}
      idioms={idioms}
      grammarTopics={grammarTopics}
      techJargon={techJargon}
      resources={resources}
      studyGuides={studyGuides}
      isAuthenticated={isAuthenticated}
      initialAccent={initialAccent}
      serverSavedItems={serverSavedItems}
    />
  );
}
