import {
  getAllDialogues,
  getAllFalseFriends,
  getAllGrammarTopics,
  getAllPronDrills,
  getAllReadings,
  getAllSpeakingScenarios,
  getAllWritingPrompts,
  getSrsCatalog,
} from "@aleng/content";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { PracticeHub } from "@/features/practice/practice-hub";

export default async function PracticePage() {
  const readings = getAllReadings();
  const dialogues = getAllDialogues();
  const pronDrills = getAllPronDrills();
  const writingPrompts = getAllWritingPrompts();
  const speakingScenarios = getAllSpeakingScenarios();
  const falseFriends = getAllFalseFriends();
  const grammarTopics = getAllGrammarTopics();
  const catalog = getSrsCatalog();

  const vocabCount = Object.keys(catalog.vocabById).filter(
    (id) => !id.startsWith("gl-")
  ).length;
  const phraseCount = Object.keys(catalog.phrasesById).length;

  let isAuthenticated = false;
  const serverCompletedPractice: Record<string, boolean> = {};

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;
    if (userId) {
      isAuthenticated = true;
      const { data: rows } = await supabase
        .from("xp_events")
        .select("source")
        .eq("user_id", userId)
        .like("source", "practice:%");

      for (const row of rows ?? []) {
        const parts = row.source.split(":");
        const itemId = parts[2];
        if (itemId) {
          serverCompletedPractice[itemId] = true;
        }
      }
    }
  }

  return (
    <PracticeHub
      readings={readings}
      dialogues={dialogues}
      pronDrills={pronDrills}
      writingPrompts={writingPrompts}
      speakingScenarios={speakingScenarios}
      libraryCounts={{
        vocab: vocabCount,
        phrases: phraseCount,
        grammar: grammarTopics.length,
        falseFriends: falseFriends.length,
      }}
      isAuthenticated={isAuthenticated}
      serverCompletedPractice={serverCompletedPractice}
    />
  );
}
