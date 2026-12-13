import { describe, expect, it } from "vitest";
import {
  A1_TOTAL_DAYS,
  buildCourseDaySlots,
  buildDailyPlan,
  findDaySlotForLesson,
  groupUnitLessonsByDay,
  isDaySlotCompleted,
  normalizeDailyMinutes,
  type DailyPlanUnitInput,
} from "../src/daily-plan";

function makeSampleUnits(withExplicitDays = false): DailyPlanUnitInput[] {
  return [
    {
      unitId: "a1-u01-hello",
      unitOrder: 1,
      titleSq: "Përshëndetjet dhe prezantimi",
      dialogueIds: ["dlg-a1-01"],
      readingIds: ["rdg-a1-01"],
      writingIds: ["wrt-a1-01"],
      lessons: Array.from({ length: 10 }, (_, idx) => ({
        id: `a1-u01-l${idx + 1}`,
        order: idx + 1,
        type: idx === 9 ? "checkpoint" : idx % 2 === 0 ? "vocab" : "grammar",
        titleSq: `Mësimi ${idx + 1}`,
        estMinutes: 10,
        xp: 15,
        ...(withExplicitDays
          ? { day: Math.floor(idx / 3) + 1, section: Math.min(5, Math.floor(idx / 2) + 1) }
          : {}),
      })),
    },
    {
      unitId: "a1-u02-family",
      unitOrder: 2,
      titleSq: "Familja dhe puna",
      dialogueIds: ["dlg-a1-02"],
      readingIds: ["rdg-a1-02"],
      writingIds: ["wrt-a1-02"],
      lessons: Array.from({ length: 10 }, (_, idx) => ({
        id: `a1-u02-l${idx + 1}`,
        order: idx + 1,
        type: idx === 9 ? "checkpoint" : "vocab",
        titleSq: `Mësimi U2-${idx + 1}`,
        estMinutes: 10,
        xp: 15,
        ...(withExplicitDays
          ? { day: Math.floor(idx / 3) + 1, section: Math.min(5, Math.floor(idx / 2) + 1) }
          : {}),
      })),
    },
  ];
}

describe("daily-plan engine", () => {
  it("normalizes dailyMinutes to 15, 30, or default 60", () => {
    expect(normalizeDailyMinutes(15)).toBe(15);
    expect(normalizeDailyMinutes(30)).toBe(30);
    expect(normalizeDailyMinutes(60)).toBe(60);
    expect(normalizeDailyMinutes(45)).toBe(60);
    expect(normalizeDailyMinutes(undefined)).toBe(60);
  });

  it("shows Day 1 of 90 with 60-minute plan for a new A1 user", () => {
    const plan = buildDailyPlan({
      levelCode: "A1",
      units: makeSampleUnits(false),
      completedLessonIds: new Set(),
      dailyMinutes: 60,
      dueSrsCount: 4,
      unresolvedMistakesCount: 2,
    });

    expect(plan).not.toBeNull();
    expect(plan!.currentDay).toBe(1);
    expect(plan!.totalDays).toBe(A1_TOTAL_DAYS);
    expect(plan!.dailyMinutes).toBe(60);
    expect(plan!.totalEstimatedMinutes).toBe(60);
    expect(plan!.newLessons.length).toBeGreaterThanOrEqual(3);
    expect(plan!.newLessonsMinutes).toBe(35);
    expect(plan!.srsReviewMinutes).toBe(15);
    expect(plan!.practiceActivity.estMinutes).toBe(10);
    expect(plan!.isCurrentDayCompleted).toBe(false);
  });

  it("scales proportionally for 30 min and 15 min plans", () => {
    const units = makeSampleUnits(false);
    const plan30 = buildDailyPlan({
      levelCode: "A1",
      units,
      completedLessonIds: new Set(),
      dailyMinutes: 30,
    })!;
    const plan15 = buildDailyPlan({
      levelCode: "A1",
      units,
      completedLessonIds: new Set(),
      dailyMinutes: 15,
    })!;

    expect(plan30.totalEstimatedMinutes).toBe(30);
    expect(plan30.newLessons.length).toBe(2);
    expect(plan15.totalEstimatedMinutes).toBe(15);
    expect(plan15.newLessons.length).toBe(1);
  });

  it("advances to Day 2 when all lessons of Day 1 are completed", () => {
    const units = makeSampleUnits(true);
    const slots = buildCourseDaySlots(units);
    const day1Ids = new Set(slots[0]!.lessons.map((l) => l.id));

    expect(isDaySlotCompleted(slots[0]!, day1Ids)).toBe(true);
    expect(isDaySlotCompleted(slots[1]!, day1Ids)).toBe(false);

    const plan = buildDailyPlan({
      levelCode: "A1",
      units,
      completedLessonIds: day1Ids,
      dailyMinutes: 60,
    })!;

    expect(plan.currentDay).toBe(2);
    expect(plan.completedDaysCount).toBe(1);
    expect(plan.unitDay).toBe(2);
  });

  it("groups lessons by explicit day and preserves section metadata", () => {
    const units = makeSampleUnits(true);
    const groups = groupUnitLessonsByDay(units[0]!.lessons);
    expect(groups.length).toBe(4);
    expect(groups[0]!.unitDay).toBe(1);
    expect(groups[0]!.lessons.length).toBe(3);
    expect(groups[0]!.section).toBe(1);
    expect(groups[0]!.sectionTitleSq).toContain("Seksioni 1");
  });

  it("finds the day slot for a specific lessonId", () => {
    const units = makeSampleUnits(true);
    const slot = findDaySlotForLesson(units, "a1-u01-l4");
    expect(slot).not.toBeNull();
    expect(slot!.unitId).toBe("a1-u01-hello");
    expect(slot!.unitDay).toBe(2);
  });
});
