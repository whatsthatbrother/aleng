import { notFound } from "next/navigation";
import { getLesson, getUnitsForLevel } from "@aleng/content";
import { DEFAULT_UNIT_UNLOCK_SCORE } from "@aleng/core";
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
  let nextUnitTitleSq: string | undefined;
  let minCheckpointScore = DEFAULT_UNIT_UNLOCK_SCORE;

  const units = getUnitsForLevel("A1");
  const unitIdx = units.findIndex((entry) => entry.unit.id === lesson.unitId);
  if (unitIdx >= 0) {
    const currentEntry = units[unitIdx]!;
    minCheckpointScore =
      currentEntry.unit.unlockRule.minCheckpointScore ??
      DEFAULT_UNIT_UNLOCK_SCORE;
    const siblings = currentEntry.lessons;
    const currentIdx = siblings.findIndex((l) => l.id === lesson.id);
    if (currentIdx >= 0 && currentIdx + 1 < siblings.length) {
      nextLessonId = siblings[currentIdx + 1]!.id;
    } else if (unitIdx + 1 < units.length) {
      const nextEntry = units[unitIdx + 1]!;
      nextLessonId = nextEntry.lessons[0]?.id;
      nextUnitTitleSq = nextEntry.unit.titleSq;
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
      nextUnitTitleSq={nextUnitTitleSq}
      minCheckpointScore={minCheckpointScore}
      isAuthenticated={isAuthenticated}
      initialAccent={initialAccent}
    />
  );
}
