"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  getDialogue,
  getDictations,
  getFinalExam,
  getGradedArticles,
  getIntlExamSets,
  getNumberListeningItems,
  getPlacementTest,
  getPronDrill,
  getReading,
  getShadowingClips,
  getSpeakingScenario,
  getWritingPrompt,
  type CefrLevel,
} from "@aleng/content";
import {
  analyzeWritingStyle,
  estimateVocabularySize,
  evaluateWritingSubmission,
  gradeDictationAnswer,
  gradeNumberAnswer,
  newCard,
  scoreFinalExam,
  scoreIntlMiniExam,
  scorePlacementTest,
  type DictationGradeResult,
  type FinalExamResult,
  type IntlMiniExamScoreResult,
  type PlacementAnswerItem,
  type PlacementResult,
  type VocabSizeEstimateResult,
  type WritingEvalResult,
  type WritingStyleAnalysis,
} from "@aleng/core";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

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

  const adminSupabase = createAdminSupabaseClient();
  if (!adminSupabase) {
    console.error("SUPABASE_SERVICE_ROLE_KEY is missing; record_practice_activity skipped");
    return {
      savedToCloud: false,
      xpEarned: xp,
      streakCurrent: 0,
      accuracyPercent: scorePercent,
      scorePercent,
    };
  }

  const { data: rpcData, error: rpcError } = await adminSupabase.rpc(
    "record_practice_activity",
    {
      p_user_id: userId,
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

  const adminSupabase = createAdminSupabaseClient();
  if (!adminSupabase) {
    console.error("SUPABASE_SERVICE_ROLE_KEY is missing; record_writing_submission skipped");
    return {
      savedToCloud: false,
      xpEarned: prompt.xp,
      streakCurrent: 0,
      evaluation,
      scorePercent,
    };
  }

  const { data: rpcData, error: rpcError } = await adminSupabase.rpc(
    "record_writing_submission",
    {
      p_user_id: userId,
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

  const adminSupabase = createAdminSupabaseClient();
  if (!adminSupabase) {
    console.error("SUPABASE_SERVICE_ROLE_KEY is missing; record_speaking_session skipped");
    return {
      savedToCloud: false,
      xpEarned: scenario.xp,
      streakCurrent: 0,
      scorePercent,
    };
  }

  const { data: rpcData, error: rpcError } = await adminSupabase.rpc(
    "record_speaking_session",
    {
      p_user_id: userId,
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

  const adminSupabase = createAdminSupabaseClient();
  if (!adminSupabase) {
    console.error("SUPABASE_SERVICE_ROLE_KEY is missing; submit_placement_attempt skipped");
    return {
      savedToCloud: false,
      xpEarned: test.xp,
      streakCurrent: 0,
      diagnosis,
    };
  }

  const { data: rpcData, error: rpcError } = await adminSupabase.rpc(
    "submit_placement_attempt",
    {
      p_user_id: userId,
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

const EXAM_RETAKE_COOLDOWN_MS = 24 * 60 * 60 * 1000;

const submitFinalExamSchema = z.object({
  testId: z.string().min(1),
  sessionId: z.string().uuid().optional(),
  selectedOptions: z
    .record(z.string(), z.number().int().min(0).max(10))
    .optional()
    .default({}),
  selectedAnswersById: z.record(z.string(), z.string()).optional(),
  writingText: z.string().trim().min(1).max(10000),
});

export interface ExamReviewItem {
  id: string;
  pickedIndex?: number;
  pickedText?: string;
  correctIndex?: number;
  correctOptionText?: string;
  correct: boolean;
  explanationSq?: string;
}

export interface SubmitFinalExamResult extends CompletePracticeResult {
  result: FinalExamResult;
  writingEval: WritingEvalResult;
  reviewItems: ExamReviewItem[];
  modelAnswerEn?: string;
  certificateId?: string;
  cooldownUntilIso?: string;
}

export async function submitFinalExamAction(
  raw: z.input<typeof submitFinalExamSchema>
): Promise<SubmitFinalExamResult> {
  const input = submitFinalExamSchema.parse(raw);
  const exam = getFinalExam(input.testId);
  if (!exam) {
    throw new Error("Provimi final nuk u gjet.");
  }

  const { supabase, userId, fallbackName } = await getAuthenticatedUser();
  if (!supabase || !userId) {
    throw new Error("Duhet të jesh i kyçur për të dorëzuar provimin final.");
  }

  const { data: latestAttempts } = await supabase
    .from("test_attempts")
    .select("passed, created_at")
    .eq("user_id", userId)
    .eq("test_id", exam.id)
    .order("created_at", { ascending: false })
    .limit(1);

  const lastAttempt = latestAttempts?.[0];
  if (lastAttempt && !lastAttempt.passed) {
    const elapsedMs = Date.now() - Date.parse(lastAttempt.created_at);
    if (elapsedMs >= 0 && elapsedMs < EXAM_RETAKE_COOLDOWN_MS) {
      const remainingHours = Math.max(
        1,
        Math.ceil((EXAM_RETAKE_COOLDOWN_MS - elapsedMs) / 3_600_000)
      );
      throw new Error(
        `Duhet të presësh edhe ${remainingHours} orë para tentativës tjetër.`
      );
    }
  }

  const adminSupabase = createAdminSupabaseClient();
  let sessionQuestionIds = exam.questions
    .slice(0, exam.questionsPerAttempt)
    .map((q) => q.id);
  let sessionOptionOrders: Record<string, number[]> = {};

  if (adminSupabase) {
    if (!input.sessionId) {
      throw new Error("Sesioni i provimit mungon. Rifresko faqen dhe provo sërish.");
    }
    const { data: sessionRow, error: sessionErr } = await adminSupabase
      .from("exam_sessions")
      .select("id, question_ids, option_orders, submitted_at")
      .eq("id", input.sessionId)
      .eq("user_id", userId)
      .eq("test_id", exam.id)
      .maybeSingle();

    if (sessionErr || !sessionRow) {
      throw new Error("Sesioni i provimit nuk u gjet ose nuk i takon këtij përdoruesi.");
    }
    if (sessionRow.submitted_at) {
      throw new Error("Ky sesion i provimit është dorëzuar tashmë.");
    }
    sessionQuestionIds = sessionRow.question_ids;
    sessionOptionOrders =
      (sessionRow.option_orders as Record<string, number[]>) ?? {};
  }

  const writingEval = evaluateWritingSubmission({
    text: input.writingText,
    minWords: exam.writingTask.minWords,
    requiredKeywords: exam.writingTask.requiredKeywords.map((k) => k.word),
  });

  const questionsById = new Map(exam.questions.map((q) => [q.id, q]));
  const sessionQuestions = sessionQuestionIds
    .map((id) => questionsById.get(id))
    .filter((q): q is NonNullable<typeof q> => Boolean(q));

  const evalRows = sessionQuestions.map((q, idx) => {
    const expectedText = q.options[q.correctIndex] ?? "";
    const pickedById = input.selectedAnswersById?.[q.id];
    const pickedDisplayIdx = input.selectedOptions[String(idx)];
    const order = sessionOptionOrders[q.id];
    const mappedOriginalIdx =
      typeof pickedDisplayIdx === "number"
        ? Array.isArray(order)
          ? order[pickedDisplayIdx]
          : pickedDisplayIdx
        : undefined;
    const pickedIdx =
      pickedById !== undefined ? q.options.indexOf(pickedById) : mappedOriginalIdx;
    const pickedText =
      pickedById !== undefined
        ? pickedById
        : typeof pickedIdx === "number"
          ? q.options[pickedIdx]
          : undefined;
    const correct =
      pickedById !== undefined
        ? pickedById === expectedText
        : pickedIdx === q.correctIndex;

    return { q, pickedIdx, pickedText, expectedText, correct };
  });

  const scored = scoreFinalExam({
    cefr: exam.cefr,
    passingScore: exam.passingScore,
    objectiveAnswers: evalRows.map((row) => ({
      skill: row.q.skill,
      correct: row.correct,
    })),
    writingScore: writingEval.score,
  });

  // When failed, return NO per-question data at all.
  // When passed, return explanations ONLY for missed questions (not the full 20-question answer key).
  const reviewItems: ExamReviewItem[] = scored.passed
    ? evalRows
        .filter((row) => !row.correct)
        .map((row) => ({
          id: row.q.id,
          pickedIndex:
            typeof row.pickedIdx === "number" && row.pickedIdx >= 0
              ? row.pickedIdx
              : undefined,
          pickedText: row.pickedText,
          correct: false,
          explanationSq: row.q.explanationSq,
        }))
    : [];

  const cooldownUntilIso = !scored.passed
    ? new Date(Date.now() + EXAM_RETAKE_COOLDOWN_MS).toISOString()
    : undefined;
  const modelAnswerEn = scored.passed
    ? exam.writingTask.modelAnswerEn
    : undefined;

  const fallbackXpEarned = scored.passed
    ? exam.xp
    : Math.max(15, Math.round(exam.xp * 0.25));

  if (!adminSupabase) {
    console.error("SUPABASE_SERVICE_ROLE_KEY is missing; submit_exam_attempt skipped");
    return {
      savedToCloud: false,
      xpEarned: fallbackXpEarned,
      streakCurrent: 0,
      result: scored,
      writingEval,
      reviewItems,
      modelAnswerEn,
      cooldownUntilIso,
    };
  }

  const { data: rpcData, error: rpcError } = await adminSupabase.rpc(
    "submit_exam_attempt",
    {
      p_user_id: userId,
      p_test_id: exam.id,
      p_overall_score: scored.overallScore,
      p_per_skill_scores: scored.perSkillScores,
      p_passed: scored.passed,
      p_fallback_name: fallbackName,
      p_session_id: input.sessionId ?? null,
    }
  );

  if (rpcError || !rpcData) {
    const msg = rpcError?.message ?? "";
    if (msg.includes("EXAM_COOLDOWN_ACTIVE")) {
      throw new Error("Duhet të presësh 24 orë pas një tentative të dështuar.");
    }
    if (msg.includes("EXAM_SESSION_ALREADY_SUBMITTED")) {
      throw new Error("Ky sesion i provimit është dorëzuar tashmë.");
    }
    console.error("submit_exam_attempt RPC failed:", rpcError);
    throw new Error("Nuk u arrit të ruhej tentativa e provimit. Provo sërish.");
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
    modelAnswerEn,
    certificateId: payload.certificate_id ?? undefined,
    cooldownUntilIso,
  };
}

async function recordInteractivePractice(params: {
  kind: "reading" | "dialogue";
  itemId: string;
  cefr: CefrLevel;
  score: number;
  xp: number;
}): Promise<{ savedToCloud: boolean; xpEarned: number; streakCurrent: number }> {
  const { supabase, userId, fallbackName } = await getAuthenticatedUser();
  if (!supabase || !userId) {
    return { savedToCloud: false, xpEarned: params.xp, streakCurrent: 0 };
  }

  const adminSupabase = createAdminSupabaseClient();
  if (!adminSupabase) {
    console.error("SUPABASE_SERVICE_ROLE_KEY is missing; record_practice_activity skipped");
    return { savedToCloud: false, xpEarned: params.xp, streakCurrent: 0 };
  }

  const { data: rpcData, error: rpcError } = await adminSupabase.rpc(
    "record_practice_activity",
    {
      p_user_id: userId,
      p_kind: params.kind,
      p_item_id: params.itemId,
      p_cefr: params.cefr,
      p_score: Number(Math.min(1, Math.max(0, params.score)).toFixed(2)),
      p_xp: params.xp,
      p_phoneme_scores: null,
      p_fallback_name: fallbackName,
    }
  );

  if (rpcError || !rpcData) {
    console.error("recordInteractivePractice RPC failed:", rpcError);
    return { savedToCloud: false, xpEarned: params.xp, streakCurrent: 0 };
  }

  const payload = rpcData as { xp_earned?: number; streak_current?: number };

  revalidatePath("/practice");
  revalidatePath("/profile");
  revalidatePath("/learn");

  return {
    savedToCloud: true,
    xpEarned: payload.xp_earned ?? params.xp,
    streakCurrent: payload.streak_current ?? 0,
  };
}

const submitDictationSchema = z.object({
  dictationId: z.string().min(1),
  userInput: z.string().trim().min(1).max(1000),
});

export interface SubmitDictationResult extends CompletePracticeResult {
  evaluation: DictationGradeResult;
  sentenceEn: string;
  translationSq: string;
}

export async function submitDictationAction(
  raw: z.input<typeof submitDictationSchema>
): Promise<SubmitDictationResult> {
  const input = submitDictationSchema.parse(raw);
  const item = getDictations().find((d) => d.id === input.dictationId);
  if (!item) {
    throw new Error(`Dictation not found: ${input.dictationId}`);
  }

  const evaluation = gradeDictationAnswer(item.sentenceEn, input.userInput);
  const accuracyPercent = Math.round(evaluation.accuracy * 100);
  const targetXp = evaluation.accuracy >= 0.6 ? item.xp : 5;

  const saved = await recordInteractivePractice({
    kind: "dialogue",
    itemId: `dictation-${item.id}`,
    cefr: item.cefr,
    score: evaluation.accuracy,
    xp: targetXp,
  });

  return {
    savedToCloud: saved.savedToCloud,
    xpEarned: saved.xpEarned,
    streakCurrent: saved.streakCurrent,
    accuracyPercent,
    scorePercent: accuracyPercent,
    evaluation,
    sentenceEn: item.sentenceEn,
    translationSq: item.translationSq,
  };
}

const submitNumbersSchema = z.object({
  answers: z
    .array(
      z.object({
        id: z.string().min(1),
        answer: z.string().max(120),
      })
    )
    .min(1)
    .max(20),
});

export interface NumberQuestionOutcome {
  id: string;
  correct: boolean;
  displayAnswer: string;
  spokenEn: string;
  translationSq: string;
}

export interface SubmitNumbersSessionResult extends CompletePracticeResult {
  results: NumberQuestionOutcome[];
  correctCount: number;
  totalCount: number;
}

export async function submitNumbersSessionAction(
  raw: z.input<typeof submitNumbersSchema>
): Promise<SubmitNumbersSessionResult> {
  const input = submitNumbersSchema.parse(raw);
  const byId = new Map(getNumberListeningItems().map((x) => [x.id, x]));

  const results: NumberQuestionOutcome[] = [];
  let correctCount = 0;

  for (const entry of input.answers) {
    const item = byId.get(entry.id);
    if (!item) continue;
    const graded = gradeNumberAnswer(item.acceptedAnswers, entry.answer);
    if (graded.correct) correctCount += 1;
    results.push({
      id: item.id,
      correct: graded.correct,
      displayAnswer: item.displayAnswer,
      spokenEn: item.spokenEn,
      translationSq: item.translationSq,
    });
  }

  const totalCount = results.length;
  const score = totalCount > 0 ? correctCount / totalCount : 0;
  const scorePercent = Math.round(score * 100);
  const targetXp = correctCount >= 4 ? 20 : 10;
  const sessionDateKey = new Date().toISOString().slice(0, 10);

  const saved = await recordInteractivePractice({
    kind: "dialogue",
    itemId: `numbers-${sessionDateKey}`,
    cefr: "B1",
    score,
    xp: targetXp,
  });

  return {
    savedToCloud: saved.savedToCloud,
    xpEarned: saved.xpEarned,
    streakCurrent: saved.streakCurrent,
    accuracyPercent: scorePercent,
    scorePercent,
    results,
    correctCount,
    totalCount,
  };
}

const submitShadowingSchema = z.object({
  clipId: z.string().min(1),
  practicedLines: z.number().int().min(1).max(20),
});

export async function submitShadowingAction(
  raw: z.input<typeof submitShadowingSchema>
): Promise<CompletePracticeResult> {
  const input = submitShadowingSchema.parse(raw);
  const clip = getShadowingClips().find((c) => c.id === input.clipId);
  if (!clip) {
    throw new Error(`Shadowing clip not found: ${input.clipId}`);
  }

  const score = Math.min(1, input.practicedLines / clip.lines.length);
  const scorePercent = Math.round(score * 100);

  const saved = await recordInteractivePractice({
    kind: "dialogue",
    itemId: `shadowing-${clip.id}`,
    cefr: clip.cefr,
    score,
    xp: clip.xp,
  });

  return {
    savedToCloud: saved.savedToCloud,
    xpEarned: saved.xpEarned,
    streakCurrent: saved.streakCurrent,
    accuracyPercent: scorePercent,
    scorePercent,
  };
}

const submitVocabTestSchema = z.object({
  responses: z
    .array(
      z.object({
        id: z.string().min(1),
        cefr: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
        known: z.boolean(),
      })
    )
    .min(6)
    .max(100),
});

export interface SubmitVocabTestResult extends CompletePracticeResult {
  estimate: VocabSizeEstimateResult;
}

export async function submitVocabTestAction(
  raw: z.input<typeof submitVocabTestSchema>
): Promise<SubmitVocabTestResult> {
  const input = submitVocabTestSchema.parse(raw);
  const estimate = estimateVocabularySize(input.responses);
  const score = Math.min(1, estimate.estimatedWords / 10000);
  const scorePercent = Math.round(score * 100);

  const saved = await recordInteractivePractice({
    kind: "reading",
    itemId: `vocab-size-${estimate.estimatedCefr}`,
    cefr: estimate.estimatedCefr,
    score,
    xp: 25,
  });

  return {
    savedToCloud: saved.savedToCloud,
    xpEarned: saved.xpEarned,
    streakCurrent: saved.streakCurrent,
    accuracyPercent: scorePercent,
    scorePercent,
    estimate,
  };
}

const submitGradedArticleSchema = z.object({
  articleId: z.string().min(1),
  level: z.enum(["L1", "L2", "L3"]),
  answers: z.record(z.string(), z.number().int().min(0).max(3)),
});

export interface SubmitGradedArticleResult extends CompletePracticeResult {
  correctCount: number;
  totalCount: number;
  feedbacks: Array<{ id: string; correct: boolean; explanationSq: string }>;
}

export async function submitGradedArticleAction(
  raw: z.input<typeof submitGradedArticleSchema>
): Promise<SubmitGradedArticleResult> {
  const input = submitGradedArticleSchema.parse(raw);
  const article = getGradedArticles().find((a) => a.id === input.articleId);
  if (!article) {
    throw new Error(`Graded article not found: ${input.articleId}`);
  }

  let correctCount = 0;
  const feedbacks = article.quiz.map((q) => {
    const ok = input.answers[q.id] === q.correctIndex;
    if (ok) correctCount += 1;
    return {
      id: q.id,
      correct: ok,
      explanationSq: q.explanationSq,
    };
  });

  const totalCount = article.quiz.length;
  const score = totalCount > 0 ? correctCount / totalCount : 1;
  const scorePercent = Math.round(score * 100);
  const cefrMap: Record<"L1" | "L2" | "L3", CefrLevel> = {
    L1: "A2",
    L2: "B2",
    L3: "C1",
  };

  const saved = await recordInteractivePractice({
    kind: "reading",
    itemId: `graded-${article.id}-${input.level}`,
    cefr: cefrMap[input.level],
    score,
    xp: article.xp,
  });

  return {
    savedToCloud: saved.savedToCloud,
    xpEarned: saved.xpEarned,
    streakCurrent: saved.streakCurrent,
    accuracyPercent: scorePercent,
    scorePercent,
    correctCount,
    totalCount,
    feedbacks,
  };
}

const submitJournalSchema = z.object({
  text: z.string().trim().min(5).max(8000),
  cefr: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).default("B1"),
});

export interface SubmitJournalResult extends CompletePracticeResult {
  analysis: WritingStyleAnalysis;
}

export async function submitJournalEntryAction(
  raw: z.input<typeof submitJournalSchema>
): Promise<SubmitJournalResult> {
  const input = submitJournalSchema.parse(raw);
  const analysis = analyzeWritingStyle(input.text);
  const targetXp = analysis.wordCount >= 30 ? 20 : 10;
  const todayIso = new Date().toISOString().slice(0, 10);

  const saved = await recordInteractivePractice({
    kind: "reading",
    itemId: `journal-${todayIso}`,
    cefr: input.cefr,
    score: analysis.clarityScore / 100,
    xp: targetXp,
  });

  return {
    savedToCloud: saved.savedToCloud,
    xpEarned: saved.xpEarned,
    streakCurrent: saved.streakCurrent,
    accuracyPercent: analysis.clarityScore,
    scorePercent: analysis.clarityScore,
    analysis,
  };
}

const submitIntlMiniExamSchema = z.object({
  examId: z.string().min(1),
  readingAnswers: z.record(z.string(), z.number().int().min(0).max(3)),
  listeningAnswers: z.record(z.string(), z.number().int().min(0).max(3)),
  writingText: z.string().trim().max(8000),
});

export interface SubmitIntlMiniExamResult extends CompletePracticeResult {
  scored: IntlMiniExamScoreResult;
  style: WritingStyleAnalysis;
  readingReview: Array<{ id: string; correct: boolean; explanationSq: string }>;
  listeningReview: Array<{ id: string; correct: boolean; explanationSq: string }>;
}

export async function submitIntlMiniExamAction(
  raw: z.input<typeof submitIntlMiniExamSchema>
): Promise<SubmitIntlMiniExamResult> {
  const input = submitIntlMiniExamSchema.parse(raw);
  const exam = getIntlExamSets().find((e) => e.id === input.examId);
  if (!exam) {
    throw new Error(`Intl exam set not found: ${input.examId}`);
  }

  let readingCorrect = 0;
  const readingReview = exam.readingQuestions.map((q) => {
    const ok = input.readingAnswers[q.id] === q.correctIndex;
    if (ok) readingCorrect += 1;
    return { id: q.id, correct: ok, explanationSq: q.explanationSq };
  });

  let listeningCorrect = 0;
  const listeningReview = exam.listeningQuestions.map((q) => {
    const ok = input.listeningAnswers[q.id] === q.correctIndex;
    if (ok) listeningCorrect += 1;
    return { id: q.id, correct: ok, explanationSq: q.explanationSq };
  });

  const writingEval = evaluateWritingSubmission({
    text: input.writingText,
    minWords: exam.writingMinWords,
    requiredKeywords: exam.writingKeywords,
  });
  const style = analyzeWritingStyle(input.writingText);

  const scored = scoreIntlMiniExam({
    examType: exam.examType,
    readingCorrect,
    readingTotal: exam.readingQuestions.length,
    listeningCorrect,
    listeningTotal: exam.listeningQuestions.length,
    writingScore: writingEval.score,
  });

  const saved = await recordInteractivePractice({
    kind: "reading",
    itemId: `intl-${exam.id}`,
    cefr: scored.cefrEquivalent,
    score: scored.accuracyPercent / 100,
    xp: exam.xp,
  });

  return {
    savedToCloud: saved.savedToCloud,
    xpEarned: saved.xpEarned,
    streakCurrent: saved.streakCurrent,
    accuracyPercent: scored.accuracyPercent,
    scorePercent: scored.accuracyPercent,
    scored,
    style,
    readingReview,
    listeningReview,
  };
}
