import { describe, expect, it } from "vitest";
import { evaluateAchievements } from "../src/achievements";

describe("evaluateAchievements", () => {
  it("returns empty array when no thresholds are met", () => {
    expect(
      evaluateAchievements({
        totalXp: 0,
        streakLongest: 0,
        completedLessonsCount: 0,
        passedUnitsCount: 0,
        readingsDone: 0,
        dialoguesDone: 0,
        pronDone: 0,
        writingOrSpeakingDone: 0,
      })
    ).toEqual([]);
  });

  it("unlocks matching slugs accurately", () => {
    const unlocked = evaluateAchievements({
      totalXp: 145,
      streakLongest: 3,
      completedLessonsCount: 2,
      passedUnitsCount: 1,
      readingsDone: 1,
      dialoguesDone: 0,
      pronDone: 1,
      writingOrSpeakingDone: 1,
    });
    expect(unlocked).toEqual([
      "first_lesson",
      "xp_100",
      "streak_3",
      "unit_master",
      "bookworm",
      "pron_pro",
      "writer_star",
    ]);
  });
});
