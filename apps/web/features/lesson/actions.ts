"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  getCourse,
  getLesson,
  getUnitsForLevel,
  type UnitWithLessons,
} from "@aleng/content";
import {
  calculateLessonXp,
  DEFAULT_UNIT_UNLOCK_SCORE,
  newCard,
  updateStreak,
} from "@aleng/core";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const completeLessonSchema = z.object({
  lessonId: z.string().min(1),
  score: z.number().min(0).max(1),
  baseXp: z.number().int().positive(),
  mistakes: z
    .array(
      z.object({
        exerciseId: z.string().min(1),
        errorTag: z.string().min(1),
        userAnswer: z.unknown(),
      })
    )
    .default([]),
  srsItems: z
    .array(
      z.object({
        itemType: z.enum(["vocab", "phrase"]),
        itemId: z.string().min(1),
      })
    )
    .default([]),
});

export type CompleteLessonInput = z.infer<typeof completeLessonSchema>;

export interface CompleteLessonResult {
  savedToCloud: boolean;
  xpEarned: number;
  perfectBonus: number;
  streakCurrent: number;
  isCheckpoint: boolean;
  checkpointPassed: boolean;
  nextUnitTitleSq?: string;
}

function getTodayUtcDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function findUnitContext(unitId: string): {
  currentUnitEntry?: UnitWithLessons;
  nextUnitEntry?: UnitWithLessons;
} {
  for (const lvl of getCourse().levels) {
    const units = getUnitsForLevel(lvl.code);
    const idx = units.findIndex((u) => u.unit.id === unitId);
    if (idx >= 0) {
      return {
        currentUnitEntry: units[idx],
        nextUnitEntry: units[idx + 1],
      };
    }
  }
  return {};
}

export async function completeLessonAction(
  rawInput: CompleteLessonInput
): Promise<CompleteLessonResult> {
  const input = completeLessonSchema.parse(rawInput);

  const lesson = getLesson(input.lessonId);
  const { currentUnitEntry, nextUnitEntry } = findUnitContext(lesson.unitId);

  const minScore =
    currentUnitEntry?.unit.unlockRule.minCheckpointScore ??
    DEFAULT_UNIT_UNLOCK_SCORE;
  const isCheckpoint = lesson.type === "checkpoint";
  const checkpointPassed = isCheckpoint ? input.score >= minScore : false;
  const nextUnitTitleSq = nextUnitEntry?.unit.titleSq;

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    const xp = calculateLessonXp({
      baseXp: input.baseXp,
      score: input.score,
    });
    return {
      savedToCloud: false,
      xpEarned: xp.totalXp,
      perfectBonus: xp.perfectBonus,
      streakCurrent: 0,
      isCheckpoint,
      checkpointPassed,
      nextUnitTitleSq,
    };
  }

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) {
    const xp = calculateLessonXp({
      baseXp: input.baseXp,
      score: input.score,
    });
    return {
      savedToCloud: false,
      xpEarned: xp.totalXp,
      perfectBonus: xp.perfectBonus,
      streakCurrent: 0,
      isCheckpoint,
      checkpointPassed,
      nextUnitTitleSq,
    };
  }

  // Ensure profile exists so user_* FK constraints always succeed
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

  const { data: existingProgress } = await supabase
    .from("user_lesson_progress")
    .select("best_score, attempts")
    .eq("user_id", userId)
    .eq("lesson_id", input.lessonId)
    .maybeSingle();

  const isReview = Boolean(existingProgress);
  const xp = calculateLessonXp({
    baseXp: input.baseXp,
    score: input.score,
    isReview,
  });

  const bestScore = Math.max(existingProgress?.best_score ?? 0, input.score);
  const attempts = (existingProgress?.attempts ?? 0) + 1;

  await supabase.from("user_lesson_progress").upsert(
    {
      user_id: userId,
      lesson_id: input.lessonId,
      status: "completed",
      best_score: bestScore,
      attempts,
      completed_at: new Date().toISOString(),
    },
    { onConflict: "user_id,lesson_id" }
  );

  await supabase.from("xp_events").insert({
    user_id: userId,
    source: `lesson:${input.lessonId}`,
    amount: xp.totalXp,
  });

  const { data: streakRow } = await supabase
    .from("streaks")
    .select("current, longest, last_active_date, freezes")
    .eq("user_id", userId)
    .maybeSingle();

  const today = getTodayUtcDate();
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

  if (input.mistakes.length > 0) {
    await supabase.from("mistakes").insert(
      input.mistakes.map((m) => ({
        user_id: userId,
        exercise_id: m.exerciseId,
        error_tag: m.errorTag,
        user_answer: m.userAnswer ?? null,
      }))
    );
  }

  if (input.srsItems.length > 0) {
    const empty = newCard();
    await supabase.from("srs_cards").upsert(
      input.srsItems.map((item) => ({
        user_id: userId,
        item_type: item.itemType,
        item_id: item.itemId,
        due: empty.due.toISOString(),
        stability: empty.stability,
        difficulty: empty.difficulty,
        elapsed_days: 0,
        scheduled_days: empty.scheduled_days,
        reps: empty.reps,
        lapses: empty.lapses,
        state: empty.state,
      })),
      { onConflict: "user_id,item_type,item_id", ignoreDuplicates: true }
    );
  }

  if (isCheckpoint && checkpointPassed) {
    await supabase.from("user_unit_progress").upsert(
      {
        user_id: userId,
        unit_id: lesson.unitId,
        status: input.score >= 1 ? "mastered" : "done",
        crowns: 1,
      },
      { onConflict: "user_id,unit_id" }
    );

    if (nextUnitEntry) {
      const { data: existingNext } = await supabase
        .from("user_unit_progress")
        .select("status")
        .eq("user_id", userId)
        .eq("unit_id", nextUnitEntry.unit.id)
        .maybeSingle();

      if (!existingNext || existingNext.status === "locked") {
        await supabase.from("user_unit_progress").upsert(
          {
            user_id: userId,
            unit_id: nextUnitEntry.unit.id,
            status: "active",
          },
          { onConflict: "user_id,unit_id" }
        );
      }
    }
  }

  revalidatePath("/learn");
  revalidatePath("/profile");

  return {
    savedToCloud: true,
    xpEarned: xp.totalXp,
    perfectBonus: xp.perfectBonus,
    streakCurrent: nextStreak.current,
    isCheckpoint,
    checkpointPassed,
    nextUnitTitleSq,
  };
}
