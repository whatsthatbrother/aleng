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
  findDaySlotForLesson,
  gradeExercise,
  isDaySlotCompleted,
} from "@aleng/core";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

const completeLessonSchema = z.object({
  lessonId: z.string().min(1),
  answers: z.record(z.string(), z.unknown()).default({}),
});

export type CompleteLessonInput = z.infer<typeof completeLessonSchema>;

export interface CompleteLessonResult {
  savedToCloud: boolean;
  accuracyPercent: number;
  xpEarned: number;
  perfectBonus: number;
  streakCurrent: number;
  isCheckpoint: boolean;
  checkpointPassed: boolean;
  nextUnitTitleSq?: string;
}

function findUnitContext(unitId: string): {
  levelCode?: string;
  levelUnits?: UnitWithLessons[];
  currentUnitEntry?: UnitWithLessons;
  nextUnitEntry?: UnitWithLessons;
} {
  for (const lvl of getCourse().levels) {
    const units = getUnitsForLevel(lvl.code);
    const idx = units.findIndex((u) => u.unit.id === unitId);
    if (idx >= 0) {
      return {
        levelCode: lvl.code,
        levelUnits: units,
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
  const { levelCode, levelUnits, currentUnitEntry, nextUnitEntry } =
    findUnitContext(lesson.unitId);

  let correctCount = 0;
  const serverMistakes: Array<{
    exerciseId: string;
    errorTag: string;
    userAnswer: unknown;
  }> = [];

  for (const exercise of lesson.exercises) {
    const userAnswer = input.answers[exercise.id];
    const result = gradeExercise(exercise, userAnswer);
    if (result.correct) {
      correctCount += 1;
    } else {
      const tags =
        exercise.errorTags.length > 0 ? exercise.errorTags : ["GENERAL"];
      for (const tag of tags) {
        serverMistakes.push({
          exerciseId: exercise.id,
          errorTag: tag,
          userAnswer: userAnswer ?? null,
        });
      }
    }
  }

  const total = lesson.exercises.length;
  const score = total > 0 ? correctCount / total : 1;
  const accuracyPercent = Math.round(score * 100);

  const srsItems = [
    ...(lesson.vocabItems ?? []).map((v) => ({
      itemType: "vocab" as const,
      itemId: v.id,
    })),
    ...(lesson.phrases ?? []).map((p) => ({
      itemType: "phrase" as const,
      itemId: p.id,
    })),
  ];

  const minScore =
    currentUnitEntry?.unit.unlockRule.minCheckpointScore ??
    DEFAULT_UNIT_UNLOCK_SCORE;
  const isCheckpoint = lesson.type === "checkpoint";
  const checkpointPassed = isCheckpoint ? score >= minScore : false;
  const nextUnitTitleSq = nextUnitEntry?.unit.titleSq;

  const fallbackXp = calculateLessonXp({
    baseXp: lesson.xp,
    score,
  });

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      savedToCloud: false,
      accuracyPercent,
      xpEarned: fallbackXp.totalXp,
      perfectBonus: fallbackXp.perfectBonus,
      streakCurrent: 0,
      isCheckpoint,
      checkpointPassed,
      nextUnitTitleSq,
    };
  }

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) {
    return {
      savedToCloud: false,
      accuracyPercent,
      xpEarned: fallbackXp.totalXp,
      perfectBonus: fallbackXp.perfectBonus,
      streakCurrent: 0,
      isCheckpoint,
      checkpointPassed,
      nextUnitTitleSq,
    };
  }

  const email =
    typeof claimsData.claims.email === "string"
      ? claimsData.claims.email
      : "nxenes";
  const fallbackName = email.split("@")[0] || "Nxënës";

  const adminSupabase = createAdminSupabaseClient();
  if (!adminSupabase) {
    console.error("SUPABASE_SERVICE_ROLE_KEY is missing; cannot call complete_lesson");
    return {
      savedToCloud: false,
      accuracyPercent,
      xpEarned: fallbackXp.totalXp,
      perfectBonus: fallbackXp.perfectBonus,
      streakCurrent: 0,
      isCheckpoint,
      checkpointPassed,
      nextUnitTitleSq,
    };
  }

  const { data: rpcData, error: rpcError } = await adminSupabase.rpc(
    "complete_lesson",
    {
      p_user_id: userId,
      p_lesson_id: lesson.id,
      p_score: score,
      p_mistakes: serverMistakes,
      p_srs_items: srsItems,
      p_next_unit_id: nextUnitEntry?.unit.id ?? null,
      p_min_checkpoint_score: minScore,
      p_fallback_name: fallbackName,
    }
  );

  if (rpcError || !rpcData) {
    console.error("complete_lesson RPC failed:", rpcError);
    return {
      savedToCloud: false,
      accuracyPercent,
      xpEarned: fallbackXp.totalXp,
      perfectBonus: fallbackXp.perfectBonus,
      streakCurrent: 0,
      isCheckpoint,
      checkpointPassed,
      nextUnitTitleSq,
    };
  }

  const payload = rpcData as {
    xp_earned?: number;
    perfect_bonus?: number;
    streak_current?: number;
    is_checkpoint?: boolean;
    checkpoint_passed?: boolean;
  };

  // Persist day completion on the server when all lessons of this day slot are completed
  if (levelCode && levelUnits && levelUnits.length > 0) {
    const planUnits = levelUnits.map(({ unit, lessons }) => ({
      unitId: unit.id,
      unitOrder: unit.order,
      titleSq: unit.titleSq,
      dialogueIds: unit.dialogueIds,
      readingIds: unit.readingIds,
      writingIds: unit.writingIds,
      lessons: lessons.map((l) => ({
        id: l.id,
        order: l.order,
        type: l.type,
        titleSq: l.titleSq,
        estMinutes: l.estMinutes,
        xp: l.xp,
        day: l.day,
        section: l.section,
      })),
    }));
    const slot = findDaySlotForLesson(planUnits, lesson.id);
    if (slot) {
      const slotLessonIds = slot.lessons.map((l) => l.id);
      const { data: doneRows } = await adminSupabase
        .from("user_lesson_progress")
        .select("lesson_id")
        .eq("user_id", userId)
        .eq("status", "completed")
        .in("lesson_id", slotLessonIds);

      const doneSet = new Set<string>(
        (doneRows ?? []).map((r) => r.lesson_id as string)
      );
      doneSet.add(lesson.id);

      if (isDaySlotCompleted(slot, doneSet)) {
        const { error: dayErr } = await adminSupabase
          .from("user_daily_progress")
          .upsert(
            {
              user_id: userId,
              level_code: levelCode,
              day_number: slot.globalDay,
              unit_id: slot.unitId,
              lesson_ids: slotLessonIds,
              completed_at: new Date().toISOString(),
            },
            { onConflict: "user_id,level_code,day_number" }
          );
        if (dayErr) {
          console.error("user_daily_progress upsert failed:", dayErr);
        }
      }
    }
  }

  revalidatePath("/learn");
  revalidatePath("/profile");
  revalidatePath("/review");

  return {
    savedToCloud: true,
    accuracyPercent,
    xpEarned: payload.xp_earned ?? fallbackXp.totalXp,
    perfectBonus: payload.perfect_bonus ?? fallbackXp.perfectBonus,
    streakCurrent: payload.streak_current ?? 0,
    isCheckpoint: payload.is_checkpoint ?? isCheckpoint,
    checkpointPassed: payload.checkpoint_passed ?? checkpointPassed,
    nextUnitTitleSq,
  };
}
