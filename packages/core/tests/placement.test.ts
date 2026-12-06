import { describe, expect, it } from "vitest";
import { scorePlacementTest, type PlacementAnswerItem } from "../src/placement";

describe("scorePlacementTest", () => {
  it("estimates A1 for low overall scores", () => {
    const answers: PlacementAnswerItem[] = [
      { cefr: "A1", skill: "vocab", correct: true },
      { cefr: "A1", skill: "grammar", correct: false },
      { cefr: "A2", skill: "reading", correct: false },
      { cefr: "B1", skill: "listening", correct: false },
    ];
    const res = scorePlacementTest(answers);
    expect(res.estimatedCefr).toBe("A1");
    expect(res.overallScore).toBe(0.25);
    expect(res.perSkillScores.vocab).toBe(1);
    expect(res.perSkillScores.grammar).toBe(0);
  });

  it("estimates B2 for >= 90% accuracy", () => {
    const answers: PlacementAnswerItem[] = Array.from({ length: 12 }, (_, idx) => ({
      cefr: idx < 3 ? "A1" : idx < 6 ? "A2" : idx < 9 ? "B1" : "B2",
      skill: (["vocab", "grammar", "reading", "listening"] as const)[idx % 4]!,
      correct: idx < 11,
    }));
    const res = scorePlacementTest(answers);
    expect(res.estimatedCefr).toBe("B2");
    expect(res.overallScore).toBe(0.92);
  });
});
