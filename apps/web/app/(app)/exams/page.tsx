import { getAllFinalExams, getCourse, getUnitsForLevel } from "@aleng/content";
import { DEFAULT_UNIT_UNLOCK_SCORE } from "@aleng/core";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  ExamHub,
  type ExamAttemptSummary,
  type UnitCheckpointRef,
} from "@/features/exams/exam-hub";

export default async function ExamsPage() {
  const exams = getAllFinalExams();
  const course = getCourse();

  const levelCheckpoints: Record<string, UnitCheckpointRef[]> = {};
  for (const lvl of course.levels) {
    const units = getUnitsForLevel(lvl.code);
    levelCheckpoints[lvl.code] = units.map((u) => ({
      checkpointId: u.lessons.find((l) => l.type === "checkpoint")?.id ?? "",
      minScore:
        u.unit.unlockRule.minCheckpointScore ?? DEFAULT_UNIT_UNLOCK_SCORE,
    }));
  }

  let isAuthenticated = false;
  const serverLessonScores: Record<string, number> = {};
  const serverExamResults: Record<string, ExamAttemptSummary> = {};

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;

    if (userId) {
      isAuthenticated = true;
      const [{ data: lessonRows }, { data: attemptRows }] = await Promise.all([
        supabase
          .from("user_lesson_progress")
          .select("lesson_id, best_score")
          .eq("user_id", userId)
          .eq("status", "completed"),
        supabase
          .from("test_attempts")
          .select("test_id, per_skill_scores, passed, created_at")
          .eq("user_id", userId)
          .like("test_id", "exam-final-%")
          .order("created_at", { ascending: false }),
      ]);

      for (const row of lessonRows ?? []) {
        serverLessonScores[row.lesson_id] = row.best_score;
      }

      for (const row of attemptRows ?? []) {
        const suffix = row.test_id.replace("exam-final-", "").toUpperCase();
        const scores = row.per_skill_scores ?? {};
        const overall =
          typeof scores.overall === "number"
            ? scores.overall
            : (["vocab", "grammar", "reading", "listening", "writing"].reduce(
                (sum, k) => sum + (typeof scores[k] === "number" ? scores[k] : 0),
                0
              ) /
                5);

        const prev = serverExamResults[suffix];
        serverExamResults[suffix] = {
          bestScore: Math.max(prev?.bestScore ?? 0, Number(overall.toFixed(2))),
          passed: Boolean(prev?.passed || row.passed),
          attempts: (prev?.attempts ?? 0) + 1,
          completedAt: prev?.completedAt ?? row.created_at,
        };
      }
    }
  }

  return (
    <ExamHub
      exams={exams}
      levelCheckpoints={levelCheckpoints}
      isAuthenticated={isAuthenticated}
      serverLessonScores={serverLessonScores}
      serverExamResults={serverExamResults}
    />
  );
}
