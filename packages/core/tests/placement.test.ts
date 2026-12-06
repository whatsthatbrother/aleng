import { describe, expect, it } from "vitest";
import { scorePlacementTest, type PlacementAnswerItem } from "../src/placement";

function makeAnswers(correctCount: number, total = 18): PlacementAnswerItem[] {
  const skills = ["vocab", "grammar", "reading", "listening"] as const;
  return Array.from({ length: total }, (_, idx) => ({
    cefr:
      idx < 3
        ? "A1"
        : idx < 6
          ? "A2"
          : idx < 9
            ? "B1"
            : idx < 12
              ? "B2"
              : idx < 15
                ? "C1"
                : "C2",
    skill: skills[idx % 4]!,
    correct: idx < correctCount,
  }));
}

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

  it("estimates B2 for mid-upper scores (0.65 - 0.79)", () => {
    const res = scorePlacementTest(makeAnswers(13));
    expect(res.overallScore).toBe(0.72);
    expect(res.estimatedCefr).toBe("B2");
  });

  it("estimates C1 for advanced scores (0.80 - 0.91)", () => {
    const res = scorePlacementTest(makeAnswers(15));
    expect(res.overallScore).toBe(0.83);
    expect(res.estimatedCefr).toBe("C1");
  });

  it("estimates C2 for >= 92% accuracy", () => {
    const res = scorePlacementTest(makeAnswers(17));
    expect(res.overallScore).toBe(0.94);
    expect(res.estimatedCefr).toBe("C2");
  });
});
