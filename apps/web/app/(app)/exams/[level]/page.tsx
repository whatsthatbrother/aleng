import { notFound } from "next/navigation";
import { getFinalExam } from "@aleng/content";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { AccentPref } from "@/lib/progress/guest-store";
import {
  FinalExamRunner,
  type PreviousExamSnapshot,
} from "@/features/exams/final-exam-runner";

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

  const todayIso = new Date().toISOString().slice(0, 10);
  let isAuthenticated = false;
  let displayName = "Nxënës";
  let initialAccent: AccentPref | undefined;
  let previousResult: PreviousExamSnapshot | null = null;

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;
    if (userId) {
      isAuthenticated = true;
      const email =
        typeof claimsData.claims.email === "string"
          ? claimsData.claims.email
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
        let bestScore = 0;
        let passedAny = false;
        let bestSkillMap: Record<string, number> = {};
        let bestDate = attemptRows[0]!.created_at;

        for (const row of attemptRows) {
          const scores = row.per_skill_scores ?? {};
          const overall =
            typeof scores.overall === "number"
              ? scores.overall
              : (["vocab", "grammar", "reading", "listening", "writing"].reduce(
                  (sum, k) => sum + (typeof scores[k] === "number" ? scores[k] : 0),
                  0
                ) /
                  5);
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
    }
  }

  const sanitizedExam = {
    ...exam,
    questions: exam.questions.map((q) => ({
      id: q.id,
      skill: q.skill,
      promptSq: q.promptSq,
      contextEn: q.contextEn,
      audioTextEn: q.audioTextEn,
      options: q.options,
    })),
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
      isAuthenticated={isAuthenticated}
      displayName={displayName}
      initialAccent={initialAccent}
      todayIso={todayIso}
      previousResult={previousResult}
    />
  );
}
