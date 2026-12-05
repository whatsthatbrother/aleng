import { notFound } from "next/navigation";
import { getCourse, getLesson, getLessonsForUnit } from "@aleng/content";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { AccentPref } from "@/lib/progress/guest-store";
import { LessonPlayer } from "@/features/lesson/lesson-player";

export default async function LessonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let lesson;
  try {
    lesson = getLesson(id);
  } catch {
    notFound();
  }

  let nextLessonId: string | undefined;
  const course = getCourse();
  for (const level of course.levels) {
    const unitSummary = level.units.find((u) => u.id === lesson.unitId);
    if (unitSummary) {
      const siblings = getLessonsForUnit(unitSummary.slug);
      const currentIdx = siblings.findIndex((l) => l.id === lesson.id);
      if (currentIdx >= 0 && currentIdx + 1 < siblings.length) {
        nextLessonId = siblings[currentIdx + 1]!.id;
      }
      break;
    }
  }

  let isAuthenticated = false;
  let initialAccent: AccentPref | undefined;

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;
    if (userId) {
      isAuthenticated = true;
      const { data: profile } = await supabase
        .from("profiles")
        .select("accent_pref")
        .eq("user_id", userId)
        .maybeSingle();

      if (profile?.accent_pref === "US" || profile?.accent_pref === "UK") {
        initialAccent = profile.accent_pref;
      }
    }
  }

  return (
    <LessonPlayer
      lesson={lesson}
      nextLessonId={nextLessonId}
      isAuthenticated={isAuthenticated}
      initialAccent={initialAccent}
    />
  );
}
