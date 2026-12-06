"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { reviewCard, type Grade } from "@aleng/core";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { SrsCardRecord } from "./types";

const submitReviewSchema = z.object({
  cardId: z.string().uuid(),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
});

const resolveMistakeSchema = z.object({
  exerciseId: z.string().min(1),
});

export async function submitSrsReviewAction(rawInput: {
  cardId: string;
  rating: 1 | 2 | 3 | 4;
}): Promise<{
  updatedCard: SrsCardRecord;
  xpEarned: number;
  streakCurrent: number;
}> {
  const input = submitReviewSchema.parse(rawInput);

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase nuk është konfiguruar.");
  }

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) {
    throw new Error("Duhet të jesh i kyçur për ta ruajtur përsëritjen.");
  }

  const { data: row, error: fetchError } = await supabase
    .from("srs_cards")
    .select("*")
    .eq("id", input.cardId)
    .eq("user_id", userId)
    .single();

  if (fetchError || !row) {
    throw new Error("Karta nuk u gjet.");
  }

  const now = new Date();
  const isDue = new Date(row.due).getTime() <= now.getTime();
  const elapsedDays = row.last_review
    ? Math.max(
        0,
        Math.round(
          (now.getTime() - new Date(row.last_review).getTime()) / 86_400_000
        )
      )
    : 0;

  const { card } = reviewCard(
    {
      due: row.due,
      stability: row.stability,
      difficulty: row.difficulty,
      scheduled_days: row.scheduled_days,
      learning_steps:
        typeof row.learning_steps === "number" ? row.learning_steps : 0,
      reps: row.reps,
      lapses: row.lapses,
      state: row.state,
      last_review: row.last_review,
    },
    input.rating as Grade,
    now
  );

  const dueIso = card.due.toISOString();
  const nowIso = now.toISOString();

  const { error: updateError } = await supabase
    .from("srs_cards")
    .update({
      due: dueIso,
      stability: card.stability,
      difficulty: card.difficulty,
      elapsed_days: elapsedDays,
      scheduled_days: card.scheduled_days,
      learning_steps: card.learning_steps,
      reps: card.reps,
      lapses: card.lapses,
      state: card.state,
      last_review: nowIso,
    })
    .eq("id", input.cardId)
    .eq("user_id", userId);

  if (updateError) {
    console.error("srs_cards update failed:", updateError);
    throw new Error("Nuk u arrit të ruhej përsëritja.");
  }

  const { error: logError } = await supabase.from("srs_review_logs").insert({
    card_id: input.cardId,
    rating: input.rating,
    reviewed_at: nowIso,
    elapsed_days: elapsedDays,
    scheduled_days: card.scheduled_days,
  });

  if (logError) {
    console.error("srs_review_logs insert failed:", logError);
  }

  const adminSupabase = createAdminSupabaseClient();
  if (!adminSupabase) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY nuk është konfiguruar.");
  }

  const { data: xpRpc, error: xpError } = await adminSupabase.rpc(
    "record_srs_review_xp",
    {
      p_user_id: userId,
      p_award_xp: isDue,
    }
  );

  if (xpError) {
    console.error("record_srs_review_xp RPC failed:", xpError);
    throw new Error("Nuk u arrit të përditësoheshin pikët e përsëritjes.");
  }

  const payload = (xpRpc ?? {}) as {
    xp_earned?: number;
    streak_current?: number;
  };
  const xpEarned = payload.xp_earned ?? (isDue ? 2 : 0);
  const streakCurrent = payload.streak_current ?? 0;

  revalidatePath("/review");
  revalidatePath("/learn");
  revalidatePath("/profile");

  const itemType: "vocab" | "phrase" =
    row.item_type === "phrase" ? "phrase" : "vocab";

  return {
    updatedCard: {
      id: row.id,
      itemType,
      itemId: row.item_id,
      due: dueIso,
      stability: card.stability,
      difficulty: card.difficulty,
      elapsedDays,
      scheduledDays: card.scheduled_days,
      learningSteps: card.learning_steps,
      reps: card.reps,
      lapses: card.lapses,
      state: card.state,
      lastReview: nowIso,
    },
    xpEarned,
    streakCurrent,
  };
}

export async function resolveMistakeAction(rawInput: {
  exerciseId: string;
}): Promise<{ xpEarned: number; streakCurrent: number }> {
  const input = resolveMistakeSchema.parse(rawInput);

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase nuk është konfiguruar.");
  }

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) {
    throw new Error("Duhet të jesh i kyçur.");
  }

  const adminSupabase = createAdminSupabaseClient();
  if (!adminSupabase) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY nuk është konfiguruar.");
  }

  const { data: resData, error: resError } = await adminSupabase.rpc(
    "resolve_mistake_and_award",
    {
      p_user_id: userId,
      p_exercise_id: input.exerciseId,
    }
  );

  if (resError) {
    console.error("resolve_mistake_and_award RPC failed:", resError);
    throw new Error("Nuk u arrit të mbyllej gabimi.");
  }

  const payload = (resData ?? {}) as {
    xp_earned?: number;
    streak_current?: number;
  };

  revalidatePath("/review");
  revalidatePath("/learn");
  revalidatePath("/profile");

  return {
    xpEarned: payload.xp_earned ?? 0,
    streakCurrent: payload.streak_current ?? 0,
  };
}
