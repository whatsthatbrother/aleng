"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { newCard, updateStreak } from "@aleng/core";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const completePracticeSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["reading", "dialogue", "pron"]),
  score: z.number().min(0).max(1),
  xp: z.number().int().positive(),
  phonemeScores: z.record(z.string(), z.number()).optional(),
});

export type CompletePracticeInput = z.infer<typeof completePracticeSchema>;

export interface CompletePracticeResult {
  savedToCloud: boolean;
  xpEarned: number;
  streakCurrent: number;
}

export async function completePracticeAction(
  rawInput: CompletePracticeInput
): Promise<CompletePracticeResult> {
  const input = completePracticeSchema.parse(rawInput);

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      savedToCloud: false,
      xpEarned: input.xp,
      streakCurrent: 0,
    };
  }

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) {
    return {
      savedToCloud: false,
      xpEarned: input.xp,
      streakCurrent: 0,
    };
  }

  const email =
    typeof claimsData.claims.email === "string"
      ? claimsData.claims.email
      : "nxenes";
  await supabase.from("profiles").upsert(
    {
      user_id: userId,
      display_name: email.split("@")[0] || "Nxënës",
    },
    { onConflict: "user_id", ignoreDuplicates: true }
  );

  await supabase.from("xp_events").insert({
    user_id: userId,
    source: `practice:${input.kind}:${input.id}`,
    amount: input.xp,
  });

  const { data: streakRow } = await supabase
    .from("streaks")
    .select("current, longest, last_active_date, freezes")
    .eq("user_id", userId)
    .maybeSingle();

  const today = new Date().toISOString().slice(0, 10);
  const nextStreak = updateStreak(
    {
      current: streakRow?.current ?? 0,
      longest: streakRow?.longest ?? 0,
      lastActiveDate: streakRow?.last_active_date ?? null,
      freezes: streakRow?.freezes ?? 0,
    },
    today
  );

  await supabase.from("streaks").upsert(
    {
      user_id: userId,
      current: nextStreak.current,
      longest: nextStreak.longest,
      last_active_date: nextStreak.lastActiveDate,
      freezes: nextStreak.freezes,
    },
    { onConflict: "user_id" }
  );

  if (input.kind === "pron") {
    await supabase.from("pron_attempts").insert({
      user_id: userId,
      drill_id: input.id,
      overall: input.score,
      phoneme_scores: input.phonemeScores ?? {},
    });
  }

  const skillName =
    input.kind === "reading"
      ? "reading"
      : input.kind === "dialogue"
        ? "listening"
        : "speaking";

  await supabase.from("skill_scores").upsert(
    {
      user_id: userId,
      skill: skillName,
      cefr_estimate: "A1",
      score: input.score,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,skill" }
  );

  revalidatePath("/practice");
  revalidatePath("/profile");
  revalidatePath("/learn");

  return {
    savedToCloud: true,
    xpEarned: input.xp,
    streakCurrent: nextStreak.current,
  };
}

const saveGlossarySchema = z.object({
  itemId: z.string().min(1),
});

export async function saveGlossaryWordToSrsAction(
  raw: z.infer<typeof saveGlossarySchema>
): Promise<{ saved: boolean }> {
  const input = saveGlossarySchema.parse(raw);

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { saved: false };
  }

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) {
    return { saved: false };
  }

  const empty = newCard();
  await supabase.from("srs_cards").upsert(
    {
      user_id: userId,
      item_type: "vocab",
      item_id: input.itemId,
      due: empty.due.toISOString(),
      stability: empty.stability,
      difficulty: empty.difficulty,
      elapsed_days: 0,
      scheduled_days: empty.scheduled_days,
      reps: empty.reps,
      lapses: empty.lapses,
      state: empty.state,
    },
    { onConflict: "user_id,item_type,item_id", ignoreDuplicates: true }
  );

  revalidatePath("/review");
  revalidatePath("/", "layout");

  return { saved: true };
}
