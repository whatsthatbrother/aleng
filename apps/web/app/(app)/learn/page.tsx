import { getLessonsForUnit, getLevel } from "@aleng/content";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { UnitPathMap } from "@/features/path/unit-path-map";

export default async function LearnPage() {
  const levelA1 = getLevel("A1");
  const unit01Lessons = getLessonsForUnit("unit-01-hello");

  let isAuthenticated = false;
  const serverCompletedLessons: Record<string, { bestScore: number }> = {};

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;

    if (userId) {
      isAuthenticated = true;
      const { data: progressRows } = await supabase
        .from("user_lesson_progress")
        .select("lesson_id, best_score, status")
        .eq("user_id", userId)
        .eq("status", "completed");

      for (const row of progressRows ?? []) {
        serverCompletedLessons[row.lesson_id] = {
          bestScore: row.best_score,
        };
      }
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Rruga e Mësimit</h1>
        <p className="text-sm text-muted-foreground">
          Ndjek hapat me radhë: çdo mësim dhe njësi hapet pas përfundimit të
          hapit paraprak.
        </p>
      </div>

      <UnitPathMap
        level={levelA1}
        activeUnitLessons={unit01Lessons}
        isAuthenticated={isAuthenticated}
        serverCompletedLessons={serverCompletedLessons}
      />
    </div>
  );
}
