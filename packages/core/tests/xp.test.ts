import { describe, expect, it } from "vitest";
import { calculateLessonXp } from "../src/xp.js";

describe("calculateLessonXp", () => {
  it("awards full XP plus perfect bonus when score is 1.0", () => {
    expect(calculateLessonXp({ baseXp: 20, score: 1 })).toEqual({
      baseEarned: 20,
      perfectBonus: 5,
      totalXp: 25,
    });
  });

  it("awards smaller perfect bonus on review sessions", () => {
    expect(
      calculateLessonXp({ baseXp: 15, score: 1, isReview: true })
    ).toEqual({
      baseEarned: 15,
      perfectBonus: 2,
      totalXp: 17,
    });
  });

  it("scales proportionally without bonus for partial scores", () => {
    expect(calculateLessonXp({ baseXp: 20, score: 0.75 })).toEqual({
      baseEarned: 15,
      perfectBonus: 0,
      totalXp: 15,
    });
  });

  it("guarantees minimum 50% effort XP for low scores", () => {
    expect(calculateLessonXp({ baseXp: 20, score: 0.2 })).toEqual({
      baseEarned: 10,
      perfectBonus: 0,
      totalXp: 10,
    });
  });
});
