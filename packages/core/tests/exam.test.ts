import { describe, expect, it } from "vitest";
import {
  getNextCefrLevel,
  isHigherCefr,
  scoreFinalExam,
  type FinalExamAnswerItem,
} from "../src/exam";

function makeObjectiveAnswers(
  perSkillCorrect: Record<"vocab" | "grammar" | "reading" | "listening", number>
): FinalExamAnswerItem[] {
  const skills = ["vocab", "grammar", "reading", "listening"] as const;
  return skills.flatMap((skill) =>
    Array.from({ length: 4 }, (_, idx) => ({
      skill,
      correct: idx < perSkillCorrect[skill],
    }))
  );
}

describe("scoreFinalExam", () => {
  it("awards distinction and next level A2 when A1 score >= 0.90", () => {
    const res = scoreFinalExam({
      cefr: "A1",
      objectiveAnswers: makeObjectiveAnswers({
        vocab: 4,
        grammar: 4,
        reading: 4,
        listening: 3,
      }),
      writingScore: 0.9,
    });
    expect(res.passed).toBe(true);
    expect(res.overallScore).toBe(0.93);
    expect(res.gradeSq).toBe("Shkëlqyeshëm");
    expect(res.nextCefr).toBe("A2");
  });

  it("passes cleanly at exact 0.75 threshold with grade Kaloi", () => {
    const res = scoreFinalExam({
      cefr: "B1",
      objectiveAnswers: makeObjectiveAnswers({
        vocab: 3,
        grammar: 3,
        reading: 3,
        listening: 3,
      }),
      writingScore: 0.75,
    });
    expect(res.passed).toBe(true);
    expect(res.overallScore).toBe(0.75);
    expect(res.gradeSq).toBe("Kaloi");
    expect(res.nextCefr).toBe("B2");
  });

  it("fails below 0.75 and identifies the weakest skill", () => {
    const res = scoreFinalExam({
      cefr: "B2",
      objectiveAnswers: makeObjectiveAnswers({
        vocab: 3,
        grammar: 2,
        reading: 3,
        listening: 4,
      }),
      writingScore: 0.45,
    });
    expect(res.passed).toBe(false);
    expect(res.overallScore).toBe(0.69);
    expect(res.gradeSq).toBe("Nuk kaloi");
    expect(res.weakestSkill).toBe("writing");
  });

  it("returns null nextCefr on C2 completion and compares ranks accurately", () => {
    const res = scoreFinalExam({
      cefr: "C2",
      objectiveAnswers: makeObjectiveAnswers({
        vocab: 4,
        grammar: 3,
        reading: 4,
        listening: 3,
      }),
      writingScore: 0.85,
    });
    expect(res.passed).toBe(true);
    expect(res.gradeSq).toBe("Shumë mirë");
    expect(res.nextCefr).toBeNull();
    expect(getNextCefrLevel("C1")).toBe("C2");
    expect(getNextCefrLevel("C2")).toBeNull();
    expect(isHigherCefr("C2", "B2")).toBe(true);
    expect(isHigherCefr("A2", "B1")).toBe(false);
  });
});
