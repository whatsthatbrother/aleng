import {
  getAllFalseFriends,
  getAllGrammarTopics,
  getSrsCatalog,
} from "@aleng/content";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { AccentPref } from "@/lib/progress/guest-store";
import { ReferenceLibrary } from "@/features/practice/reference-library";

export default async function ReferenceLibraryPage() {
  const catalog = getSrsCatalog();
  const vocabItems = Object.values(catalog.vocabById).filter(
    (v) => !v.id.startsWith("gl-")
  );
  const phrases = Object.values(catalog.phrasesById);
  const grammarTopics = getAllGrammarTopics();
  const falseFriends = getAllFalseFriends();

  let isAuthenticated = false;
  let initialAccent: AccentPref | undefined;
  const serverSavedSrsIds: string[] = [];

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
          .eq("item_type", "vocab"),
      ]);

      if (profile?.accent_pref === "US" || profile?.accent_pref === "UK") {
        initialAccent = profile.accent_pref;
      }
      for (const c of cards ?? []) {
        serverSavedSrsIds.push(c.item_id);
      }
    }
  }

  return (
    <ReferenceLibrary
      vocabItems={vocabItems}
      phrases={phrases}
      grammarTopics={grammarTopics}
      falseFriends={falseFriends}
      isAuthenticated={isAuthenticated}
      initialAccent={initialAccent}
      serverSavedSrsIds={serverSavedSrsIds}
    />
  );
}
