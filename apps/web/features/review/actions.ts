"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { reviewCard, updateStreak, type Grade } from "@aleng/core";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { SrsCardRecord } from "./types";

const submitReviewSchema = z.object({
  cardId: z.string().uuid(),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
});

const resolveMistakeSchema = z.object({
  exerciseId: z.string().min(1),
});

function getTodayUtcDate(): string {
  return new Date().toISOString().slice(0, 10);
}

async function bumpStreakAndXp(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  userId: string,
  xpAmount: number,
  source: string
): Promise<number> {
  await supabase.from("xp_events").insert({
    user_id: userId,
    source,
    amount: xpAmount,
  });

  const { data: streakRow } = await supabase
    .from("streaks")
    .select("current, longest, last_active_date, freezes")
    .eq("user_id", userId)
    .maybeSingle();

  const nextStreak = updateStreak(
    {
      current: streakRow?.current ?? 0,
      longest: streakRow?.longest ?? 0,
      lastActiveDate: streakRow?.last_active_date ?? null,
      freezes: streakRow?.freezes ?? 0,
    },
    getTodayUtcDate()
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

  return nextStreak.current;
}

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
      learning_steps: 0,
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
      reps: card.reps,
      lapses: card.lapses,
      state: card.state,
      last_review: nowIso,
    })
    .eq("id", input.cardId)
    .eq("user_id", userId);

  if (updateError) {
    throw new Error(`Gabim gjatë ruajtjes: ${updateError.message}`);
  }

  await supabase.from("srs_review_logs").insert({
    card_id: input.cardId,
    rating: input.rating,
    reviewed_at: nowIso,
    elapsed_days: elapsedDays,
    scheduled_days: card.scheduled_days,
  });

  const xpEarned = 2;
  const streakCurrent = await bumpStreakAndXp(
    supabase,
    userId,
    xpEarned,
    "srs_review"
  );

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

  await supabase
    .from("mistakes")
    .update({ resolved: true })
    .eq("user_id", userId)
    .eq("exercise_id", input.exerciseId)
    .eq("resolved", false);

  const xpEarned = 3;
  const streakCurrent = await bumpStreakAndXp(
    supabase,
    userId,
    xpEarned,
    "mistake_resolved"
  );

  revalidatePath("/review");
  revalidatePath("/learn");
  revalidatePath("/profile");

  return { xpEarned, streakCurrent };
}
