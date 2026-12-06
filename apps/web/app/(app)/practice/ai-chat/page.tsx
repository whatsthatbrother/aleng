import { AiVoiceChat } from "@/features/practice/ai-voice-chat";
import type { AccentPref } from "@/lib/progress/guest-store";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function AiVoiceChatPage() {
  let isAuthenticated = false;
  let initialAccent: AccentPref | undefined;
  let initialCefr: "A1" | "A2" | "B1" | "B2" | "C1" | "C2" = "B1";

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;
    if (userId) {
      isAuthenticated = true;
      const { data: profile } = await supabase
        .from("profiles")
        .select("accent_pref, current_level")
        .eq("user_id", userId)
        .maybeSingle();
      if (profile?.accent_pref === "US" || profile?.accent_pref === "UK") {
        initialAccent = profile.accent_pref;
      }
      if (
        profile?.current_level === "A1" ||
        profile?.current_level === "A2" ||
        profile?.current_level === "B1" ||
        profile?.current_level === "B2" ||
        profile?.current_level === "C1" ||
        profile?.current_level === "C2"
      ) {
        initialCefr = profile.current_level;
      }
    }
  }

  return (
    <AiVoiceChat
      isAuthenticated={isAuthenticated}
      initialAccent={initialAccent}
      initialCefr={initialCefr}
    />
  );
}
