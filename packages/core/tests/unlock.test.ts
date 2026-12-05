import { describe, expect, it } from "vitest";
import { isLevelUnlocked, isUnitUnlocked } from "../src/unlock.js";

describe("unlock rules", () => {
  it("always unlocks unit 1", () => {
    expect(isUnitUnlocked({ unitOrder: 1 })).toBe(true);
  });

  it("unlocks subsequent unit only when checkpoint >= 0.8", () => {
    expect(
      isUnitUnlocked({ unitOrder: 2, previousUnitCheckpointScore: 0.79 })
    ).toBe(false);
    expect(
      isUnitUnlocked({ unitOrder: 2, previousUnitCheckpointScore: 0.8 })
    ).toBe(true);
    expect(isUnitUnlocked({ unitOrder: 2 })).toBe(false);
  });

  it("always unlocks level 1", () => {
    expect(isLevelUnlocked({ levelOrder: 1 })).toBe(true);
  });

  it("requires >= 0.75 in all 4 skills to unlock next level", () => {
    expect(
      isLevelUnlocked({
        levelOrder: 2,
        previousLevelExamScores: {
          listening: 0.9,
          speaking: 0.8,
          reading: 0.85,
          writing: 0.74,
        },
      })
    ).toBe(false);

    expect(
      isLevelUnlocked({
        levelOrder: 2,
        previousLevelExamScores: {
          listening: 0.75,
          speaking: 0.8,
          reading: 0.85,
          writing: 0.76,
        },
      })
    ).toBe(true);
  });
});
