"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  getNextCefrLevel,
  isHigherCefr,
  newCard,
  updateStreak,
} from "@aleng/core";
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

function inferCefrFromId(
  id: string
): "A1" | "A2" | "B1" | "B2" | "C1" | "C2" {
  if (id.startsWith("c2-")) return "C2";
  if (id.startsWith("c1-")) return "C1";
  if (id.startsWith("b2-")) return "B2";
  if (id.startsWith("b1-")) return "B1";
  if (id.startsWith("a2-")) return "A2";
  return "A1";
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
      cefr_estimate: inferCefrFromId(input.id),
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

const submitWritingSchema = z.object({
  promptId: z.string().min(1),
  text: z.string().min(1),
  score: z.number().min(0).max(1),
  feedback: z.unknown(),
  xp: z.number().int().positive(),
});

export async function submitWritingAction(
  raw: z.infer<typeof submitWritingSchema>
): Promise<CompletePracticeResult> {
  const input = submitWritingSchema.parse(raw);

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { savedToCloud: false, xpEarned: input.xp, streakCurrent: 0 };
  }

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) {
    return { savedToCloud: false, xpEarned: input.xp, streakCurrent: 0 };
  }

  const email =
    typeof claimsData.claims.email === "string"
      ? claimsData.claims.email
      : "nxenes";
  await supabase.from("profiles").upsert(
    { user_id: userId, display_name: email.split("@")[0] || "Nxënës" },
    { onConflict: "user_id", ignoreDuplicates: true }
  );

  await supabase.from("writing_submissions").insert({
    user_id: userId,
    prompt_id: input.promptId,
    text: input.text,
    ai_feedback: input.feedback ?? {},
    score: input.score,
  });

  await supabase.from("xp_events").insert({
    user_id: userId,
    source: `practice:writing:${input.promptId}`,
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

  await supabase.from("skill_scores").upsert(
    {
      user_id: userId,
      skill: "writing",
      cefr_estimate: inferCefrFromId(input.promptId),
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

const completeSpeakingSchema = z.object({
  scenarioId: z.string().min(1),
  transcript: z.unknown(),
  feedback: z.unknown(),
  durationSeconds: z.number().int().nonnegative(),
  xp: z.number().int().positive(),
  score: z.number().min(0).max(1),
});

export async function completeSpeakingScenarioAction(
  raw: z.infer<typeof completeSpeakingSchema>
): Promise<CompletePracticeResult> {
  const input = completeSpeakingSchema.parse(raw);

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { savedToCloud: false, xpEarned: input.xp, streakCurrent: 0 };
  }

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) {
    return { savedToCloud: false, xpEarned: input.xp, streakCurrent: 0 };
  }

  const email =
    typeof claimsData.claims.email === "string"
      ? claimsData.claims.email
      : "nxenes";
  await supabase.from("profiles").upsert(
    { user_id: userId, display_name: email.split("@")[0] || "Nxënës" },
    { onConflict: "user_id", ignoreDuplicates: true }
  );

  await supabase.from("speaking_sessions").insert({
    user_id: userId,
    scenario_id: input.scenarioId,
    transcript: input.transcript ?? [],
    feedback: input.feedback ?? {},
    duration_s: input.durationSeconds,
  });

  await supabase.from("xp_events").insert({
    user_id: userId,
    source: `practice:speaking:${input.scenarioId}`,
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

  await supabase.from("skill_scores").upsert(
    {
      user_id: userId,
      skill: "speaking",
      cefr_estimate: inferCefrFromId(input.scenarioId),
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

const submitPlacementSchema = z.object({
  testId: z.string().min(1),
  estimatedCefr: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
  perSkillScores: z.record(z.string(), z.number()),
  passed: z.boolean(),
  xp: z.number().int().positive(),
});

export async function submitPlacementTestAction(
  raw: z.infer<typeof submitPlacementSchema>
): Promise<CompletePracticeResult> {
  const input = submitPlacementSchema.parse(raw);

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { savedToCloud: false, xpEarned: input.xp, streakCurrent: 0 };
  }

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) {
    return { savedToCloud: false, xpEarned: input.xp, streakCurrent: 0 };
  }

  const email =
    typeof claimsData.claims.email === "string"
      ? claimsData.claims.email
      : "nxenes";
  await supabase.from("profiles").upsert(
    {
      user_id: userId,
      display_name: email.split("@")[0] || "Nxënës",
      current_level: input.estimatedCefr,
    },
    { onConflict: "user_id" }
  );

  await supabase.from("test_attempts").insert({
    user_id: userId,
    test_id: input.testId,
    per_skill_scores: input.perSkillScores,
    passed: input.passed,
  });

  await supabase.from("xp_events").insert({
    user_id: userId,
    source: `placement:${input.testId}`,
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

  revalidatePath("/practice");
  revalidatePath("/profile");
  revalidatePath("/learn");

  return {
    savedToCloud: true,
    xpEarned: input.xp,
    streakCurrent: nextStreak.current,
  };
}

const submitFinalExamSchema = z.object({
  testId: z.string().min(1),
  cefr: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
  overallScore: z.number().min(0).max(1),
  perSkillScores: z.record(z.string(), z.number()),
  passed: z.boolean(),
  xp: z.number().int().positive(),
});

export async function submitFinalExamAction(
  raw: z.infer<typeof submitFinalExamSchema>
): Promise<CompletePracticeResult> {
  const input = submitFinalExamSchema.parse(raw);
  const xpEarned = input.passed
    ? input.xp
    : Math.max(15, Math.round(input.xp * 0.25));

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { savedToCloud: false, xpEarned, streakCurrent: 0 };
  }

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) {
    return { savedToCloud: false, xpEarned, streakCurrent: 0 };
  }

  const email =
    typeof claimsData.claims.email === "string"
      ? claimsData.claims.email
      : "nxenes";

  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("current_level")
    .eq("user_id", userId)
    .maybeSingle();

  const existingLevel =
    existingProfile?.current_level === "A2" ||
    existingProfile?.current_level === "B1" ||
    existingProfile?.current_level === "B2" ||
    existingProfile?.current_level === "C1" ||
    existingProfile?.current_level === "C2"
      ? existingProfile.current_level
      : "A1";

  let nextProfileLevel = existingLevel;
  if (input.passed) {
    const promoted = getNextCefrLevel(input.cefr) ?? input.cefr;
    if (isHigherCefr(promoted, existingLevel)) {
      nextProfileLevel = promoted;
    }
  }

  await supabase.from("profiles").upsert(
    {
      user_id: userId,
      display_name: email.split("@")[0] || "Nxënës",
      current_level: nextProfileLevel,
    },
    { onConflict: "user_id" }
  );

  await supabase.from("test_attempts").insert({
    user_id: userId,
    test_id: input.testId,
    per_skill_scores: {
      ...input.perSkillScores,
      overall: input.overallScore,
    },
    passed: input.passed,
  });

  await supabase.from("xp_events").insert({
    user_id: userId,
    source: `exam:${input.testId}`,
    amount: xpEarned,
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

  const skillKeys = ["vocab", "grammar", "reading", "listening", "writing"] as const;
  const nowIso = new Date().toISOString();
  await Promise.all(
    skillKeys.map((skill) =>
      supabase.from("skill_scores").upsert(
        {
          user_id: userId,
          skill,
          cefr_estimate: input.cefr,
          score: input.perSkillScores[skill] ?? 0,
          updated_at: nowIso,
        },
        { onConflict: "user_id,skill" }
      )
    )
  );

  revalidatePath("/exams");
  revalidatePath(`/exams/${input.cefr}`);
  revalidatePath("/learn");
  revalidatePath("/practice");
  revalidatePath("/profile");

  return {
    savedToCloud: true,
    xpEarned,
    streakCurrent: nextStreak.current,
  };
}
