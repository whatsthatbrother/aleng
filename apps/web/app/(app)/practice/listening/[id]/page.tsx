import { notFound } from "next/navigation";
import { getDialogue } from "@aleng/content";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { AccentPref } from "@/lib/progress/guest-store";
import { DialoguePlayer } from "@/features/practice/dialogue-player";

export default async function DialoguePracticePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let dialogue;
  try {
    dialogue = getDialogue(id);
  } catch {
    notFound();
  }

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
    <DialoguePlayer
      dialogue={dialogue}
      isAuthenticated={isAuthenticated}
      initialAccent={initialAccent}
      serverSavedPhraseIds={serverSavedPhraseIds}
    />
  );
}
