import { notFound } from "next/navigation";
import { getPronDrill } from "@aleng/content";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { AccentPref } from "@/lib/progress/guest-store";
import { PronunciationLab } from "@/features/practice/pronunciation-lab";

export default async function PronunciationPracticePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let drill;
  try {
    drill = getPronDrill(id);
  } catch {
    notFound();
  }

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
    <PronunciationLab
      drill={drill}
      isAuthenticated={isAuthenticated}
      initialAccent={initialAccent}
    />
  );
}
