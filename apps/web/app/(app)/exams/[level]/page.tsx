import { notFound } from "next/navigation";
import { getFinalExam } from "@aleng/content";
import { selectFinalExamQuestions } from "@aleng/core";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getServerAuthClaims } from "@/lib/supabase/server";
import type { AccentPref } from "@/lib/progress/guest-store";
import {
  FinalExamRunner,
  type PreviousExamSnapshot,
} from "@/features/exams/final-exam-runner";

const EXAM_RETAKE_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export default async function FinalExamLevelPage({
  params,
}: {
  params: Promise<{ level: string }>;
}) {
  const { level } = await params;
  const exam = getFinalExam(level);
  if (!exam) {
    notFound();
  }

  const nowDate = new Date();
  const nowMs = nowDate.getTime();
  const todayIso = nowDate.toISOString().slice(0, 10);
  let isAuthenticated = false;
  let displayName = "Nxënës";
  let initialAccent: AccentPref | undefined;
  let previousResult: PreviousExamSnapshot | null = null;
  let cooldownUntilIso: string | undefined;
  let sessionId: string | undefined;
  let activeQuestionIds: string[] = [];
  let activeOptionOrders: Record<string, number[]> = {};

  const { supabase, claims, userId } = await getServerAuthClaims();
  if (supabase && userId) {
    isAuthenticated = true;
    const email =
      typeof claims?.email === "string"
        ? claims.email
        : "nxenes";
    displayName = email.split("@")[0] || "Nxënës";

      const [{ data: profile }, { data: attemptRows }, { data: certRow }] =
        await Promise.all([
          supabase
            .from("profiles")
            .select("display_name, accent_pref")
            .eq("user_id", userId)
            .maybeSingle(),
          supabase
            .from("test_attempts")
            .select("per_skill_scores, passed, created_at")
            .eq("user_id", userId)
            .eq("test_id", exam.id)
            .order("created_at", { ascending: false }),
          supabase
            .from("certificates")
            .select("id")
            .eq("user_id", userId)
            .eq("test_id", exam.id)
            .maybeSingle(),
        ]);

      if (profile?.display_name) {
        displayName = profile.display_name;
      }
      if (profile?.accent_pref === "US" || profile?.accent_pref === "UK") {
        initialAccent = profile.accent_pref;
      }

      if (attemptRows && attemptRows.length > 0) {
        const latest = attemptRows[0]!;
        if (!latest.passed) {
          const unlockMs = Date.parse(latest.created_at) + EXAM_RETAKE_COOLDOWN_MS;
          if (unlockMs > nowMs) {
            cooldownUntilIso = new Date(unlockMs).toISOString();
          }
        }

        let bestScore = 0;
        let passedAny = false;
        let bestSkillMap: Record<string, number> = {};
        let bestDate = latest.created_at;

        for (const row of attemptRows) {
          const scores = row.per_skill_scores ?? {};
          const overall =
            typeof scores.overall === "number"
              ? scores.overall
              : ["vocab", "grammar", "reading", "listening", "writing"].reduce(
                  (sum, k) => sum + (typeof scores[k] === "number" ? scores[k] : 0),
                  0
                ) / 5;
          if (row.passed) passedAny = true;
          if (overall >= bestScore) {
            bestScore = Number(overall.toFixed(2));
            bestSkillMap = scores;
            bestDate = row.created_at;
          }
        }

        previousResult = {
          bestScore,
          passed: passedAny,
          attempts: attemptRows.length,
          perSkillScores: bestSkillMap,
          completedAt: bestDate,
          certificateId: certRow?.id,
        };
      }

      if (!cooldownUntilIso) {
        const adminSupabase = createAdminSupabaseClient();
        if (adminSupabase) {
          const cutoffIso = new Date(nowMs - EXAM_RETAKE_COOLDOWN_MS).toISOString();
          const { data: existingSession } = await adminSupabase
            .from("exam_sessions")
            .select("id, question_ids, option_orders")
            .eq("user_id", userId)
            .eq("test_id", exam.id)
            .is("submitted_at", null)
            .gte("started_at", cutoffIso)
            .order("started_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          const questionBankIds = new Set(exam.questions.map((q) => q.id));
          const hasValidExisting =
            existingSession &&
            Array.isArray(existingSession.question_ids) &&
            existingSession.question_ids.length > 0 &&
            existingSession.question_ids.every((id) => questionBankIds.has(id));

          if (hasValidExisting && existingSession) {
            sessionId = existingSession.id;
            activeQuestionIds = existingSession.question_ids;
            activeOptionOrders =
              (existingSession.option_orders as Record<string, number[]>) ?? {};
          } else {
            const selection = selectFinalExamQuestions({
              questions: exam.questions,
              questionsPerAttempt: exam.questionsPerAttempt,
              minPerSkill: exam.minPerSkill,
            });
            const { data: insertedSession } = await adminSupabase
              .from("exam_sessions")
              .insert({
                user_id: userId,
                test_id: exam.id,
                question_ids: selection.questionIds,
                option_orders: selection.optionOrders,
              })
              .select("id")
              .single();

            sessionId = insertedSession?.id;
            activeQuestionIds = selection.questionIds;
            activeOptionOrders = selection.optionOrders;
          }
        }
      }
    }

  if (activeQuestionIds.length === 0) {
    const fallbackSelection = selectFinalExamQuestions({
      questions: exam.questions,
      questionsPerAttempt: exam.questionsPerAttempt,
      minPerSkill: exam.minPerSkill,
    });
    activeQuestionIds = fallbackSelection.questionIds;
    activeOptionOrders = fallbackSelection.optionOrders;
  }

  const questionsById = new Map(exam.questions.map((q) => [q.id, q]));
  const shuffledQuestions = activeQuestionIds
    .map((qId) => questionsById.get(qId))
    .filter((q): q is NonNullable<typeof q> => Boolean(q))
    .map((q) => {
      const order = activeOptionOrders[q.id];
      const orderedOptions =
        Array.isArray(order) && order.length === q.options.length
          ? order.map((idx) => q.options[idx] ?? q.options[0]!)
          : q.options;
      return {
        id: q.id,
        skill: q.skill,
        passageId: q.passageId,
        promptSq: q.promptSq,
        contextEn: q.contextEn,
        audioTextEn: q.audioTextEn,
        options: orderedOptions,
      };
    });

  const usedPassageIds = new Set(
    shuffledQuestions
      .map((q) => q.passageId)
      .filter((id): id is string => Boolean(id))
  );
  const activePassages =
    usedPassageIds.size > 0
      ? exam.readingPassages.filter((p) => usedPassageIds.has(p.id))
      : exam.readingPassages;

  const sanitizedExam = {
    ...exam,
    readingPassages: activePassages,
    questions: shuffledQuestions,
    writingTask: {
      titleSq: exam.writingTask.titleSq,
      promptSq: exam.writingTask.promptSq,
      minWords: exam.writingTask.minWords,
      requiredKeywords: exam.writingTask.requiredKeywords,
    },
  };

  return (
    <FinalExamRunner
      exam={sanitizedExam}
      sessionId={sessionId}
      isAuthenticated={isAuthenticated}
      displayName={displayName}
      initialAccent={initialAccent}
      todayIso={todayIso}
      previousResult={previousResult}
      cooldownUntilIso={cooldownUntilIso}
    />
  );
}
