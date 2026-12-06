import { notFound } from "next/navigation";
import { getFinalExam } from "@aleng/content";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { AccentPref } from "@/lib/progress/guest-store";
import {
  FinalExamRunner,
  type PreviousExamSnapshot,
} from "@/features/exams/final-exam-runner";

const EXAM_RETAKE_COOLDOWN_MS = 15 * 60 * 1000;

function seededShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    seed ^= seedStr.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const nextRand = () => {
    seed += 0x6d2b79f5;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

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
  let userIdKey = "anon";
  let attemptCount = 0;
  let displayName = "Nxënës";
  let initialAccent: AccentPref | undefined;
  let previousResult: PreviousExamSnapshot | null = null;
  let cooldownUntilIso: string | undefined;

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;
    if (userId) {
      isAuthenticated = true;
      userIdKey = userId;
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
        attemptCount = attemptRows.length;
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
    }
  }

  const seedBase = `${userIdKey}:${exam.id}:${attemptCount}`;
  const shuffledQuestions = seededShuffle(
    exam.questions.map((q) => ({
      id: q.id,
      skill: q.skill,
      promptSq: q.promptSq,
      contextEn: q.contextEn,
      audioTextEn: q.audioTextEn,
      options: seededShuffle(q.options, `${seedBase}:${q.id}`),
    })),
    seedBase
  );

  const sanitizedExam = {
    ...exam,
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
      isAuthenticated={isAuthenticated}
      displayName={displayName}
      initialAccent={initialAccent}
      todayIso={todayIso}
      previousResult={previousResult}
      cooldownUntilIso={cooldownUntilIso}
    />
  );
}
