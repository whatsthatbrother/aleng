import {
  getLibraryVocab,
  getSrsCatalog,
  getTechJargon,
  type CefrLevel,
} from "@aleng/content";
import { VocabSizeTest, type VocabTestWord } from "@/features/practice/vocab-size-test";
import type { AccentPref } from "@/lib/progress/guest-store";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const CEFR_BANDS: CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
const WORDS_PER_BAND = 8;

function buildStratifiedTestDeck(): VocabTestWord[] {
  const libVocab = getLibraryVocab();
  const techJargon = getTechJargon();
  const catalog = getSrsCatalog();

  const poolByCefr: Record<CefrLevel, VocabTestWord[]> = {
    A1: [],
    A2: [],
    B1: [],
    B2: [],
    C1: [],
    C2: [],
  };
  const seenLemmas = new Set<string>();

  const pushCandidate = (candidate: VocabTestWord) => {
    const key = candidate.lemma.trim().toLowerCase();
    if (!key || key.includes("—") || seenLemmas.has(key)) return;
    seenLemmas.add(key);
    poolByCefr[candidate.cefr].push(candidate);
  };

  for (const v of libVocab) {
    pushCandidate({
      id: v.id,
      lemma: v.lemma,
      cefr: v.cefr,
      ipaUs: v.ipaUs,
      ipaUk: v.ipaUk,
      meaningSq: v.meaningSq,
    });
  }

  for (const t of techJargon) {
    pushCandidate({
      id: t.id,
      lemma: t.term,
      cefr: t.cefr,
      ipaUs: t.ipaUs,
      ipaUk: t.ipaUk,
      meaningSq: t.meaningSq,
    });
  }

  // Supplement higher bands (e.g. C2) cleanly from course lessons via SRS catalog
  for (const v of Object.values(catalog.vocabById)) {
    if (v.id.startsWith("lib-iv-") || v.id.startsWith("gl-")) continue;
    pushCandidate({
      id: v.id,
      lemma: v.lemma,
      cefr: v.cefr,
      ipaUs: v.ipaUs,
      ipaUk: v.ipaUk,
      meaningSq: v.senses[0]?.meaningSq ?? v.lemma,
    });
  }

  const deck: VocabTestWord[] = [];
  for (const band of CEFR_BANDS) {
    const candidates = poolByCefr[band];
    const step = Math.max(1, Math.floor(candidates.length / WORDS_PER_BAND));
    const picked: VocabTestWord[] = [];
    for (let i = 0; i < candidates.length && picked.length < WORDS_PER_BAND; i += step) {
      picked.push(candidates[i]!);
    }
    deck.push(...picked.slice(0, WORDS_PER_BAND));
  }

  return deck;
}

export default async function VocabTestPracticePage() {
  const words = buildStratifiedTestDeck();

  let isAuthenticated = false;
  let initialAccent: AccentPref | undefined;
  const serverSavedVocabIds: string[] = [];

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
        serverSavedVocabIds.push(c.item_id);
      }
    }
  }

  return (
    <VocabSizeTest
      words={words}
      isAuthenticated={isAuthenticated}
      initialAccent={initialAccent}
      serverSavedVocabIds={serverSavedVocabIds}
    />
  );
}
