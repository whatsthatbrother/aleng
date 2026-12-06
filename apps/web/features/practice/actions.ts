"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  getDialogue,
  getFinalExam,
  getPlacementTest,
  getPronDrill,
  getReading,
  getSpeakingScenario,
  getWritingPrompt,
  type CefrLevel,
} from "@aleng/content";
import {
  evaluateWritingSubmission,
  newCard,
  scoreFinalExam,
  scorePlacementTest,
  type FinalExamResult,
  type PlacementAnswerItem,
  type PlacementResult,
  type WritingEvalResult,
} from "@aleng/core";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface CompletePracticeResult {
  savedToCloud: boolean;
  xpEarned: number;
  streakCurrent: number;
  accuracyPercent?: number;
  scorePercent?: number;
}

const completePracticeSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("reading"),
    id: z.string().min(1),
    answers: z.record(z.string(), z.number().int().min(0).max(10)).default({}),
  }),
  z.object({
    kind: z.literal("dialogue"),
    id: z.string().min(1),
    answers: z.record(z.string(), z.number().int().min(0).max(10)).default({}),
  }),
  z.object({
    kind: z.literal("pron"),
    id: z.string().min(1),
    score: z.number().min(0).max(1),
    phonemeScores: z.record(z.string(), z.number().min(0).max(100)).optional(),
  }),
]);

export type CompletePracticeInput = z.infer<typeof completePracticeSchema>;

async function getAuthenticatedUser() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { supabase: null, userId: null, fallbackName: "Nxënës" };

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub ?? null;
  const email =
    typeof claimsData?.claims?.email === "string"
      ? claimsData.claims.email
      : "nxenes";
  return {
    supabase,
    userId,
    fallbackName: email.split("@")[0] || "Nxënës",
  };
}

export async function completePracticeAction(
  rawInput: CompletePracticeInput
): Promise<CompletePracticeResult> {
  const input = completePracticeSchema.parse(rawInput);

  let cefr: CefrLevel = "A1";
  let xp = 15;
  let score = 0;
  let phonemeScores: Record<string, number> | undefined;

  if (input.kind === "reading") {
    const reading = getReading(input.id);
    cefr = reading.cefr;
    xp = reading.xp;
    const correctCount = reading.quiz.filter(
      (q) => input.answers[q.id] === q.correctIndex
    ).length;
    score = reading.quiz.length > 0 ? correctCount / reading.quiz.length : 1;
  } else if (input.kind === "dialogue") {
    const dialogue = getDialogue(input.id);
    cefr = dialogue.cefr;
    xp = dialogue.xp;
    const correctCount = dialogue.quiz.filter(
      (q) => input.answers[q.id] === q.correctIndex
    ).length;
    score = dialogue.quiz.length > 0 ? correctCount / dialogue.quiz.length : 1;
  } else {
    const drill = getPronDrill(input.id);
    cefr = drill.cefr;
    xp = drill.xp;
    score = Number(Math.min(1, Math.max(0, input.score)).toFixed(2));
    phonemeScores = input.phonemeScores;
  }

  const scorePercent = Math.round(score * 100);
  const { supabase, userId, fallbackName } = await getAuthenticatedUser();
  if (!supabase || !userId) {
    return {
      savedToCloud: false,
      xpEarned: xp,
      streakCurrent: 0,
      accuracyPercent: scorePercent,
      scorePercent,
    };
  }

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "record_practice_activity",
    {
      p_kind: input.kind,
      p_item_id: input.id,
      p_cefr: cefr,
      p_score: score,
      p_xp: xp,
      p_phoneme_scores: phonemeScores ?? null,
      p_fallback_name: fallbackName,
    }
  );

  if (rpcError || !rpcData) {
    console.error("record_practice_activity RPC failed:", rpcError);
    return {
      savedToCloud: false,
      xpEarned: xp,
      streakCurrent: 0,
      accuracyPercent: scorePercent,
      scorePercent,
    };
  }

  const payload = rpcData as { xp_earned?: number; streak_current?: number };

  revalidatePath("/practice");
  revalidatePath("/profile");
  revalidatePath("/learn");

  return {
    savedToCloud: true,
    xpEarned: payload.xp_earned ?? xp,
    streakCurrent: payload.streak_current ?? 0,
    accuracyPercent: scorePercent,
    scorePercent,
  };
}

const saveGlossarySchema = z.object({
  itemId: z.string().min(1),
  itemType: z.enum(["vocab", "phrase"]).default("vocab"),
});

export async function saveGlossaryWordToSrsAction(
  raw: z.input<typeof saveGlossarySchema>
): Promise<{ saved: boolean }> {
  const input = saveGlossarySchema.parse(raw);

  const { supabase, userId } = await getAuthenticatedUser();
  if (!supabase || !userId) {
    return { saved: false };
  }

  const empty = newCard();
  const { error } = await supabase.from("srs_cards").upsert(
    {
      user_id: userId,
      item_type: input.itemType,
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

  if (error) {
    console.error("saveGlossaryWordToSrsAction failed:", error);
    return { saved: false };
  }

  revalidatePath("/review");
  revalidatePath("/", "layout");

  return { saved: true };
}

const submitWritingSchema = z.object({
  promptId: z.string().min(1),
  text: z.string().trim().min(1).max(10000),
});

export interface SubmitWritingResult extends CompletePracticeResult {
  evaluation: WritingEvalResult;
  scorePercent: number;
}

export async function submitWritingAction(
  raw: z.infer<typeof submitWritingSchema>
): Promise<SubmitWritingResult> {
  const input = submitWritingSchema.parse(raw);
  const prompt = getWritingPrompt(input.promptId);

  const evaluation = evaluateWritingSubmission({
    text: input.text,
    minWords: prompt.minWords,
    requiredKeywords: prompt.requiredKeywords.map((k) => k.word),
  });
  const scorePercent = Math.round(evaluation.score * 100);

  const { supabase, userId, fallbackName } = await getAuthenticatedUser();
  if (!supabase || !userId) {
    return {
      savedToCloud: false,
      xpEarned: prompt.xp,
      streakCurrent: 0,
      evaluation,
      scorePercent,
    };
  }

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "record_writing_submission",
    {
      p_prompt_id: prompt.id,
      p_cefr: prompt.cefr,
      p_text: input.text,
      p_feedback: evaluation,
      p_score: evaluation.score,
      p_xp: prompt.xp,
      p_fallback_name: fallbackName,
    }
  );

  if (rpcError || !rpcData) {
    console.error("record_writing_submission RPC failed:", rpcError);
    return {
      savedToCloud: false,
      xpEarned: prompt.xp,
      streakCurrent: 0,
      evaluation,
      scorePercent,
    };
  }

  const payload = rpcData as { xp_earned?: number; streak_current?: number };

  revalidatePath("/practice");
  revalidatePath("/profile");
  revalidatePath("/learn");

  return {
    savedToCloud: true,
    xpEarned: payload.xp_earned ?? prompt.xp,
    streakCurrent: payload.streak_current ?? 0,
    evaluation,
    scorePercent,
  };
}

const completeSpeakingSchema = z.object({
  scenarioId: z.string().min(1),
  transcript: z
    .array(
      z.object({
        turnId: z.string().min(1),
        aiTextEn: z.string().max(1000).optional(),
        aiTranslationSq: z.string().max(1000).optional(),
        userReply: z.string().max(1000),
        feedbackSq: z.string().max(1000).optional(),
        tipSq: z.string().max(1000).optional(),
      })
    )
    .max(30),
  durationSeconds: z.number().int().min(0).max(3600),
});

export async function completeSpeakingScenarioAction(
  raw: z.infer<typeof completeSpeakingSchema>
): Promise<CompletePracticeResult> {
  const input = completeSpeakingSchema.parse(raw);
  const scenario = getSpeakingScenario(input.scenarioId);

  let hitCount = 0;
  for (let i = 0; i < scenario.turns.length; i++) {
    const turn = scenario.turns[i]!;
    const entry =
      input.transcript.find((t) => t.turnId === turn.id) ??
      input.transcript[i];
    if (!entry) continue;
    const evalRes = evaluateWritingSubmission({
      text: entry.userReply,
      minWords: 2,
      requiredKeywords: turn.acceptedKeywords,
    });
    if (evalRes.matchedKeywords.length > 0 && evalRes.issues.length === 0) {
      hitCount += 1;
    }
  }

  const score = Number(
    Math.max(0.6, hitCount / Math.max(1, scenario.turns.length)).toFixed(2)
  );
  const scorePercent = Math.round(score * 100);

  const { supabase, userId, fallbackName } = await getAuthenticatedUser();
  if (!supabase || !userId) {
    return {
      savedToCloud: false,
      xpEarned: scenario.xp,
      streakCurrent: 0,
      scorePercent,
    };
  }

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "record_speaking_session",
    {
      p_scenario_id: scenario.id,
      p_cefr: scenario.cefr,
      p_transcript: input.transcript,
      p_feedback: { goalsCount: scenario.goalsSq.length },
      p_duration_s: input.durationSeconds,
      p_score: score,
      p_xp: scenario.xp,
      p_fallback_name: fallbackName,
    }
  );

  if (rpcError || !rpcData) {
    console.error("record_speaking_session RPC failed:", rpcError);
    return {
      savedToCloud: false,
      xpEarned: scenario.xp,
      streakCurrent: 0,
      scorePercent,
    };
  }

  const payload = rpcData as { xp_earned?: number; streak_current?: number };

  revalidatePath("/practice");
  revalidatePath("/profile");
  revalidatePath("/learn");

  return {
    savedToCloud: true,
    xpEarned: payload.xp_earned ?? scenario.xp,
    streakCurrent: payload.streak_current ?? 0,
    scorePercent,
  };
}

const submitPlacementSchema = z.object({
  testId: z.string().min(1),
  selectedIndices: z.array(z.number().int().min(-1).max(10)).min(1).max(50),
});

export interface SubmitPlacementResult extends CompletePracticeResult {
  diagnosis: PlacementResult;
}

export async function submitPlacementTestAction(
  raw: z.infer<typeof submitPlacementSchema>
): Promise<SubmitPlacementResult> {
  const input = submitPlacementSchema.parse(raw);
  const test = getPlacementTest();
  if (test.id !== input.testId) {
    throw new Error("Testi diagnostikues nuk përputhet.");
  }

  const answers: PlacementAnswerItem[] = test.questions.map((q, idx) => ({
    cefr: q.cefr,
    skill: q.skill,
    correct: input.selectedIndices[idx] === q.correctIndex,
  }));

  const diagnosis = scorePlacementTest(answers);
  const passed = diagnosis.overallScore >= 0.45;

  const { supabase, userId, fallbackName } = await getAuthenticatedUser();
  if (!supabase || !userId) {
    return {
      savedToCloud: false,
      xpEarned: test.xp,
      streakCurrent: 0,
      diagnosis,
    };
  }

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "submit_placement_attempt",
    {
      p_test_id: test.id,
      p_estimated_cefr: diagnosis.estimatedCefr,
      p_per_skill_scores: diagnosis.perSkillScores,
      p_passed: passed,
      p_fallback_name: fallbackName,
    }
  );

  if (rpcError || !rpcData) {
    console.error("submit_placement_attempt RPC failed:", rpcError);
    return {
      savedToCloud: false,
      xpEarned: test.xp,
      streakCurrent: 0,
      diagnosis,
    };
  }

  const payload = rpcData as { xp_earned?: number; streak_current?: number };

  revalidatePath("/practice");
  revalidatePath("/profile");
  revalidatePath("/learn");

  return {
    savedToCloud: true,
    xpEarned: payload.xp_earned ?? test.xp,
    streakCurrent: payload.streak_current ?? 0,
    diagnosis,
  };
}

const submitFinalExamSchema = z.object({
  testId: z.string().min(1),
  selectedOptions: z.record(z.string(), z.number().int().min(0).max(10)),
  writingText: z.string().trim().min(1).max(10000),
});

export interface ExamReviewItem {
  id: string;
  pickedIndex?: number;
  correctIndex: number;
  correct: boolean;
  explanationSq: string;
}

export interface SubmitFinalExamResult extends CompletePracticeResult {
  result: FinalExamResult;
  writingEval: WritingEvalResult;
  reviewItems: ExamReviewItem[];
  modelAnswerEn: string;
  certificateId?: string;
}

export async function submitFinalExamAction(
  raw: z.infer<typeof submitFinalExamSchema>
): Promise<SubmitFinalExamResult> {
  const input = submitFinalExamSchema.parse(raw);
  const exam = getFinalExam(input.testId);
  if (!exam) {
    throw new Error("Provimi final nuk u gjet.");
  }

  const writingEval = evaluateWritingSubmission({
    text: input.writingText,
    minWords: exam.writingTask.minWords,
    requiredKeywords: exam.writingTask.requiredKeywords.map((k) => k.word),
  });

  const reviewItems: ExamReviewItem[] = exam.questions.map((q, idx) => {
    const picked = input.selectedOptions[String(idx)];
    const correct = picked === q.correctIndex;
    return {
      id: q.id,
      pickedIndex: picked,
      correctIndex: q.correctIndex,
      correct,
      explanationSq: q.explanationSq,
    };
  });

  const scored = scoreFinalExam({
    cefr: exam.cefr,
    passingScore: exam.passingScore,
    objectiveAnswers: exam.questions.map((q, idx) => ({
      skill: q.skill,
      correct: reviewItems[idx]!.correct,
    })),
    writingScore: writingEval.score,
  });

  const fallbackXpEarned = scored.passed
    ? exam.xp
    : Math.max(15, Math.round(exam.xp * 0.25));

  const { supabase, userId, fallbackName } = await getAuthenticatedUser();
  if (!supabase || !userId) {
    return {
      savedToCloud: false,
      xpEarned: fallbackXpEarned,
      streakCurrent: 0,
      result: scored,
      writingEval,
      reviewItems,
      modelAnswerEn: exam.writingTask.modelAnswerEn,
    };
  }

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "submit_exam_attempt",
    {
      p_test_id: exam.id,
      p_overall_score: scored.overallScore,
      p_per_skill_scores: scored.perSkillScores,
      p_passed: scored.passed,
      p_fallback_name: fallbackName,
    }
  );

  if (rpcError || !rpcData) {
    console.error("submit_exam_attempt RPC failed:", rpcError);
    return {
      savedToCloud: false,
      xpEarned: fallbackXpEarned,
      streakCurrent: 0,
      result: scored,
      writingEval,
      reviewItems,
      modelAnswerEn: exam.writingTask.modelAnswerEn,
    };
  }

  const payload = rpcData as {
    xp_earned?: number;
    streak_current?: number;
    certificate_id?: string | null;
  };

  revalidatePath("/exams");
  revalidatePath(`/exams/${exam.cefr}`);
  revalidatePath("/learn");
  revalidatePath("/practice");
  revalidatePath("/profile");

  return {
    savedToCloud: true,
    xpEarned: payload.xp_earned ?? fallbackXpEarned,
    streakCurrent: payload.streak_current ?? 0,
    result: scored,
    writingEval,
    reviewItems,
    modelAnswerEn: exam.writingTask.modelAnswerEn,
    certificateId: payload.certificate_id ?? undefined,
  };
}
