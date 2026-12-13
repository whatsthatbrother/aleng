export type DailyMinutes = 15 | 30 | 60;

export const DEFAULT_DAILY_MINUTES: DailyMinutes = 60;
export const ALLOWED_DAILY_MINUTES: readonly DailyMinutes[] = [15, 30, 60];
export const A1_TOTAL_DAYS = 90;

export function normalizeDailyMinutes(value: unknown): DailyMinutes {
  if (value === 15 || value === 30 || value === 60) return value;
  return DEFAULT_DAILY_MINUTES;
}

export interface DailyPlanLessonInput {
  id: string;
  order: number;
  type: string;
  titleSq: string;
  estMinutes: number;
  xp: number;
  day?: number;
  section?: number;
}

export interface DailyPlanUnitInput {
  unitId: string;
  unitOrder: number;
  titleSq: string;
  dialogueIds?: string[];
  readingIds?: string[];
  writingIds?: string[];
  lessons: DailyPlanLessonInput[];
}

export interface UnitDayGroup {
  unitDay: number;
  section: number | null;
  sectionTitleSq: string | null;
  lessons: DailyPlanLessonInput[];
}

export interface CourseDaySlot {
  globalDay: number;
  unitId: string;
  unitOrder: number;
  unitTitleSq: string;
  unitDay: number;
  section: number | null;
  sectionTitleSq: string | null;
  lessons: DailyPlanLessonInput[];
  dialogueIds: string[];
  readingIds: string[];
  writingIds: string[];
}

export type DailyPracticeKind =
  | "dictation"
  | "shadowing"
  | "reading"
  | "dialogue"
  | "writing";

export interface DailyPracticeActivity {
  kind: DailyPracticeKind;
  titleSq: string;
  subtitleSq: string;
  href: string;
  estMinutes: number;
}

export interface DailyPlanLessonItem extends DailyPlanLessonInput {
  completed: boolean;
}

export interface DailyPlanSummary {
  levelCode: string;
  currentDay: number;
  totalDays: number;
  completedDaysCount: number;
  dailyMinutes: DailyMinutes;
  unitId: string;
  unitOrder: number;
  unitTitleSq: string;
  unitDay: number;
  isCurrentDayCompleted: boolean;
  allCourseDaysCompleted: boolean;
  newLessons: DailyPlanLessonItem[];
  newLessonsMinutes: number;
  srsReviewMinutes: number;
  dueSrsCount: number;
  unresolvedMistakesCount: number;
  practiceActivity: DailyPracticeActivity;
  totalEstimatedMinutes: number;
}

export const SECTION_TITLES_SQ: Record<number, string> = {
  1: "Seksioni 1 · Fjalor & Gramatikë A",
  2: "Seksioni 2 · Dialog, Shqiptim & Të folur",
  3: "Seksioni 3 · Fjalor, Tregim & Gramatikë B",
  4: "Seksioni 4 · Dialog 2, Diktim & Shkrim",
  5: "Seksioni 5 · Përsëritje, Teste & Checkpoint",
};

export function getSectionTitleSq(section?: number | null): string | null {
  if (!section) return null;
  return SECTION_TITLES_SQ[section] ?? `Seksioni ${section}`;
}

/**
 * Groups a unit's lessons into day buckets (1..8).
 * If lessons have explicit `day` values, uses them; otherwise falls back to
 * balanced 3-4 lesson days so every unit is cleanly grouped in the UI and daily plan.
 */
export function groupUnitLessonsByDay(
  lessons: DailyPlanLessonInput[]
): UnitDayGroup[] {
  const sorted = [...lessons].sort((a, b) => a.order - b.order);
  if (sorted.length === 0) return [];

  const hasExplicitDays = sorted.some((l) => typeof l.day === "number");
  if (hasExplicitDays) {
    const map = new Map<number, DailyPlanLessonInput[]>();
    let lastDay = 1;
    for (const lesson of sorted) {
      const d = typeof lesson.day === "number" ? lesson.day : lastDay;
      lastDay = d;
      const bucket = map.get(d) ?? [];
      bucket.push(lesson);
      map.set(d, bucket);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([unitDay, dayLessons]) => {
        const firstSection =
          dayLessons.find((l) => typeof l.section === "number")?.section ?? null;
        return {
          unitDay,
          section: firstSection,
          sectionTitleSq: getSectionTitleSq(firstSection),
          lessons: dayLessons,
        };
      });
  }

  // Fallback grouping for units without explicit `day` yet (e.g. 10-lesson units -> 3 days of 4, 3, 3)
  const chunkSizes: number[] = [];
  let remaining = sorted.length;
  while (remaining > 0) {
    if (remaining <= 4) {
      chunkSizes.push(remaining);
      remaining = 0;
    } else if (remaining === 5) {
      chunkSizes.push(3, 2);
      remaining = 0;
    } else if (remaining === 7) {
      chunkSizes.push(4, 3);
      remaining = 0;
    } else if (remaining === 10) {
      chunkSizes.push(4, 3, 3);
      remaining = 0;
    } else {
      chunkSizes.push(3);
      remaining -= 3;
    }
  }

  const groups: UnitDayGroup[] = [];
  let offset = 0;
  for (let i = 0; i < chunkSizes.length; i++) {
    const size = chunkSizes[i]!;
    const slice = sorted.slice(offset, offset + size);
    offset += size;
    const firstSection =
      slice.find((l) => typeof l.section === "number")?.section ?? null;
    groups.push({
      unitDay: i + 1,
      section: firstSection,
      sectionTitleSq: getSectionTitleSq(firstSection),
      lessons: slice,
    });
  }
  return groups;
}

export function buildCourseDaySlots(
  units: DailyPlanUnitInput[]
): CourseDaySlot[] {
  const sortedUnits = [...units].sort((a, b) => a.unitOrder - b.unitOrder);
  const slots: CourseDaySlot[] = [];
  let globalDay = 1;

  for (const unit of sortedUnits) {
    const groups = groupUnitLessonsByDay(unit.lessons);
    for (const group of groups) {
      slots.push({
        globalDay,
        unitId: unit.unitId,
        unitOrder: unit.unitOrder,
        unitTitleSq: unit.titleSq,
        unitDay: group.unitDay,
        section: group.section,
        sectionTitleSq: group.sectionTitleSq,
        lessons: group.lessons,
        dialogueIds: unit.dialogueIds ?? [],
        readingIds: unit.readingIds ?? [],
        writingIds: unit.writingIds ?? [],
      });
      globalDay += 1;
    }
  }

  return slots;
}

export function findDaySlotForLesson(
  units: DailyPlanUnitInput[],
  lessonId: string
): CourseDaySlot | null {
  const slots = buildCourseDaySlots(units);
  return slots.find((slot) => slot.lessons.some((l) => l.id === lessonId)) ?? null;
}

export function isDaySlotCompleted(
  slot: CourseDaySlot,
  completedLessonIds: ReadonlySet<string>
): boolean {
  return (
    slot.lessons.length > 0 &&
    slot.lessons.every((lesson) => completedLessonIds.has(lesson.id))
  );
}

function pickPracticeActivity(
  slot: CourseDaySlot,
  estMinutes: number
): DailyPracticeActivity {
  const rotation: DailyPracticeKind[] = [
    "dictation",
    "shadowing",
    "reading",
    "dialogue",
    "writing",
  ];
  const preferred = rotation[(slot.globalDay - 1) % rotation.length]!;

  const readingId = slot.readingIds[(slot.unitDay - 1) % Math.max(1, slot.readingIds.length)];
  const dialogueId =
    slot.dialogueIds[(slot.unitDay - 1) % Math.max(1, slot.dialogueIds.length)];
  const writingId = slot.writingIds[(slot.unitDay - 1) % Math.max(1, slot.writingIds.length)];

  if (preferred === "reading" && readingId) {
    return {
      kind: "reading",
      titleSq: "Histori leximi",
      subtitleSq: `Lexo dhe kupto tekstin e Njësisë ${slot.unitOrder}`,
      href: `/practice/reading/${readingId}`,
      estMinutes,
    };
  }
  if (preferred === "dialogue" && dialogueId) {
    return {
      kind: "dialogue",
      titleSq: "Dialog dëgjimi",
      subtitleSq: `Dëgjo bisedën reale të Njësisë ${slot.unitOrder}`,
      href: `/practice/listening/${dialogueId}`,
      estMinutes,
    };
  }
  if (preferred === "writing" && writingId) {
    return {
      kind: "writing",
      titleSq: "Detyrë shkrimi",
      subtitleSq: `Praktiko shkrimin me temën e Njësisë ${slot.unitOrder}`,
      href: `/practice/writing/${writingId}`,
      estMinutes,
    };
  }
  if (preferred === "shadowing") {
    return {
      kind: "shadowing",
      titleSq: "Shadowing (përsëritje me zë)",
      subtitleSq: "Dëgjo dhe përsërit fjali natyrale për rrjedhshmëri",
      href: "/practice/shadowing",
      estMinutes,
    };
  }
  return {
    kind: "dictation",
    titleSq: "Diktim dëgjimi",
    subtitleSq: "Dëgjo fjalinë dhe shkruaje saktë në anglisht",
    href: "/practice/dictation",
    estMinutes,
  };
}

export function buildDailyPlan(input: {
  levelCode: string;
  units: DailyPlanUnitInput[];
  completedLessonIds: ReadonlySet<string>;
  serverCompletedDaysCount?: number;
  dailyMinutes?: DailyMinutes;
  dueSrsCount?: number;
  unresolvedMistakesCount?: number;
}): DailyPlanSummary | null {
  const slots = buildCourseDaySlots(input.units);
  if (slots.length === 0) return null;

  const dailyMinutes = normalizeDailyMinutes(input.dailyMinutes);
  const dueSrsCount = Math.max(0, input.dueSrsCount ?? 0);
  const unresolvedMistakesCount = Math.max(0, input.unresolvedMistakesCount ?? 0);

  const totalDays =
    input.levelCode === "A1"
      ? Math.max(A1_TOTAL_DAYS, slots.length)
      : Math.max(1, slots.length);

  const derivedCompletedDays = slots.filter((slot) =>
    isDaySlotCompleted(slot, input.completedLessonIds)
  ).length;
  const completedDaysCount = Math.max(
    derivedCompletedDays,
    input.serverCompletedDaysCount ?? 0
  );

  const firstIncompleteSlot = slots.find(
    (slot) => !isDaySlotCompleted(slot, input.completedLessonIds)
  );
  const activeSlot = firstIncompleteSlot ?? slots[slots.length - 1]!;
  const allCourseDaysCompleted = !firstIncompleteSlot;
  const currentDay = Math.min(totalDays, activeSlot.globalDay);

  // Proportional time budget & lesson slicing for 60 / 30 / 15 min
  const budget =
    dailyMinutes === 15
      ? { maxLessons: 1, lessonMins: 9, srsMins: 3, practiceMins: 3 }
      : dailyMinutes === 30
        ? { maxLessons: 2, lessonMins: 18, srsMins: 7, practiceMins: 5 }
        : { maxLessons: activeSlot.lessons.length, lessonMins: 35, srsMins: 15, practiceMins: 10 };

  // Keep already-completed lessons of today + up to remaining budget for incomplete ones
  const rawLessons = activeSlot.lessons.map((l) => ({
    ...l,
    completed: input.completedLessonIds.has(l.id),
  }));

  let selectedLessons: DailyPlanLessonItem[];
  if (dailyMinutes === 60) {
    selectedLessons = rawLessons;
  } else {
    const incomplete = rawLessons.filter((l) => !l.completed);
    const completed = rawLessons.filter((l) => l.completed);
    selectedLessons =
      incomplete.length > 0
        ? incomplete.slice(0, budget.maxLessons)
        : completed.slice(0, budget.maxLessons);
  }

  const isCurrentDayCompleted =
    selectedLessons.length > 0 && selectedLessons.every((l) => l.completed);

  const practiceActivity = pickPracticeActivity(activeSlot, budget.practiceMins);

  return {
    levelCode: input.levelCode,
    currentDay,
    totalDays,
    completedDaysCount,
    dailyMinutes,
    unitId: activeSlot.unitId,
    unitOrder: activeSlot.unitOrder,
    unitTitleSq: activeSlot.unitTitleSq,
    unitDay: activeSlot.unitDay,
    isCurrentDayCompleted,
    allCourseDaysCompleted,
    newLessons: selectedLessons,
    newLessonsMinutes: budget.lessonMins,
    srsReviewMinutes: budget.srsMins,
    dueSrsCount,
    unresolvedMistakesCount,
    practiceActivity,
    totalEstimatedMinutes:
      budget.lessonMins + budget.srsMins + budget.practiceMins,
  };
}
