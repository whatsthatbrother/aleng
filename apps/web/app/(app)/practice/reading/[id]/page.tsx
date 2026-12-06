import { notFound } from "next/navigation";
import { getReading } from "@aleng/content";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { AccentPref } from "@/lib/progress/guest-store";
import { ReadingPlayer } from "@/features/practice/reading-player";

export default async function ReadingPracticePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let reading;
  try {
    reading = getReading(id);
  } catch {
    notFound();
  }

  let isAuthenticated = false;
  let initialAccent: AccentPref | undefined;
  const serverSavedSrsIds: string[] = [];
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
          .select("item_type, item_id")
          .eq("user_id", userId),
      ]);

      if (profile?.accent_pref === "US" || profile?.accent_pref === "UK") {
        initialAccent = profile.accent_pref;
      }
      for (const c of cards ?? []) {
        if (c.item_type === "phrase") {
          serverSavedPhraseIds.push(c.item_id);
        } else {
          serverSavedSrsIds.push(c.item_id);
        }
      }
    }
  }

  return (
    <ReadingPlayer
      reading={reading}
      isAuthenticated={isAuthenticated}
      initialAccent={initialAccent}
      serverSavedSrsIds={serverSavedSrsIds}
      serverSavedPhraseIds={serverSavedPhraseIds}
    />
  );
}
