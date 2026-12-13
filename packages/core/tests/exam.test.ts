import { describe, expect, it } from "vitest";
import { getAllFinalExams } from "@aleng/content";
import {
  evaluateExamAntiGamingStats,
  evaluateLongestOptionStrategy,
  evaluateShortestOptionStrategy,
  getNextCefrLevel,
  isHigherCefr,
  scoreFinalExam,
  selectFinalExamQuestions,
  type ExamObjectiveSkill,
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

function makeSeededRng(seedInit = 12345): () => number {
  let seed = seedInit;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

describe("selectFinalExamQuestions", () => {
  const skills: ExamObjectiveSkill[] = [
    "vocab",
    "grammar",
    "reading",
    "listening",
  ];
  const bank = skills.flatMap((skill) =>
    Array.from({ length: 15 }, (_, idx) => ({
      id: `q-${skill}-${idx + 1}`,
      skill,
      options: ["A", "B", "C", "D"],
    }))
  );

  it("selects 20 unique questions meeting minPerSkill and builds valid option permutations", () => {
    const payload = selectFinalExamQuestions({
      questions: bank,
      questionsPerAttempt: 20,
      minPerSkill: { vocab: 5, grammar: 5, reading: 5, listening: 5 },
      rng: makeSeededRng(42),
    });

    expect(payload.selectedQuestions).toHaveLength(20);
    expect(new Set(payload.questionIds).size).toBe(20);

    for (const skill of skills) {
      const count = payload.selectedQuestions.filter(
        (q) => q.skill === skill
      ).length;
      expect(count).toBe(5);
    }

    for (const q of payload.selectedQuestions) {
      const order = payload.optionOrders[q.id];
      expect(order).toBeDefined();
      expect([...order!].sort((a, b) => a - b)).toEqual([0, 1, 2, 3]);
    }
  });

  it("produces different question selections across different RNG seeds", () => {
    const a = selectFinalExamQuestions({
      questions: bank,
      questionsPerAttempt: 20,
      rng: makeSeededRng(101),
    });
    const b = selectFinalExamQuestions({
      questions: bank,
      questionsPerAttempt: 20,
      rng: makeSeededRng(202),
    });

    expect(a.questionIds).not.toEqual(b.questionIds);
  });

  it("scores 20-question attempts (5 per objective skill) accurately", () => {
    const answers: FinalExamAnswerItem[] = skills.flatMap((skill) =>
      Array.from({ length: 5 }, (_, idx) => ({
        skill,
        correct: idx < 4,
      }))
    );
    const res = scoreFinalExam({
      cefr: "A2",
      objectiveAnswers: answers,
      writingScore: 0.8,
    });
    expect(res.overallScore).toBe(0.8);
    expect(res.passed).toBe(true);
    expect(res.gradeSq).toBe("Shumë mirë");
  });

  it("keeps reading questions grouped into complete passages when passageId is present", () => {
    const withPassages = [
      ...Array.from({ length: 15 }, (_, i) => ({
        id: `r-${i + 1}`,
        skill: "reading" as const,
        passageId: `p-${Math.floor(i / 5) + 1}`,
        options: ["A", "B", "C", "D"],
      })),
      ...(["vocab", "grammar", "listening"] as const).flatMap((skill) =>
        Array.from({ length: 15 }, (_, i) => ({
          id: `${skill}-${i + 1}`,
          skill,
          options: ["A", "B", "C", "D"],
        }))
      ),
    ];

    const payload = selectFinalExamQuestions({
      questions: withPassages,
      questionsPerAttempt: 20,
      minPerSkill: { vocab: 5, grammar: 5, reading: 5, listening: 5 },
      rng: makeSeededRng(77),
    });

    const readingSelected = payload.selectedQuestions.filter(
      (q) => q.skill === "reading"
    );
    expect(readingSelected).toHaveLength(5);
    const uniquePassages = new Set(readingSelected.map((q) => q.passageId));
    expect(uniquePassages.size).toBe(1);
  });
});

describe("final exam anti-gaming length and index balance", () => {
  it("ensures longest, shortest, and always-pick-option-N strategies all score < 40% and length ranks stay in 15%-35%", () => {
    const exams = getAllFinalExams();
    expect(exams).toHaveLength(6);
    for (const exam of exams) {
      const report = evaluateExamAntiGamingStats(exam.questions);
      const longStats = evaluateLongestOptionStrategy(exam.questions);
      const shortStats = evaluateShortestOptionStrategy(exam.questions);

      // "Always pick longest" < 40% total, dominant <= 30%
      expect(
        longStats.longestCorrectRate,
        `${exam.cefr} overall longest-option rate`
      ).toBeLessThan(0.4);
      expect(
        longStats.dominantLongestRate,
        `${exam.cefr} overall dominant-longest rate`
      ).toBeLessThanOrEqual(0.3);

      // "Always pick shortest" (both unique and tie-inclusive) < 40% total, dominant <= 30%
      expect(
        shortStats.uniqueShortestRate,
        `${exam.cefr} overall unique-shortest rate`
      ).toBeLessThan(0.4);
      expect(
        shortStats.shortestCorrectRate,
        `${exam.cefr} overall shortest-option rate`
      ).toBeLessThan(0.4);
      expect(
        shortStats.dominantShortestRate,
        `${exam.cefr} overall dominant-shortest rate`
      ).toBeLessThanOrEqual(0.3);

      // Length-rank distribution (1=shortest .. 4=longest): each rank in [15%, 35%]
      for (let rank = 0; rank < 4; rank++) {
        const rate = report.lengthRankRates[rank]!;
        expect(
          rate,
          `${exam.cefr} length rank ${rank + 1} rate (${(rate * 100).toFixed(1)}%)`
        ).toBeGreaterThanOrEqual(0.15);
        expect(
          rate,
          `${exam.cefr} length rank ${rank + 1} rate (${(rate * 100).toFixed(1)}%)`
        ).toBeLessThanOrEqual(0.35);
      }

      // "Always pick option N" (N = 0, 1, 2, 3): each < 40%
      for (let optIdx = 0; optIdx < 4; optIdx++) {
        const rate = report.alwaysPickIndexRates[optIdx]!;
        expect(
          rate,
          `${exam.cefr} always-pick option ${optIdx} rate (${(rate * 100).toFixed(1)}%)`
        ).toBeLessThan(0.4);
      }

      // Per-skill symmetric checks
      for (const sk of ["vocab", "grammar", "reading", "listening"] as const) {
        expect(
          longStats.bySkill[sk].longestCorrectRate,
          `${exam.cefr} ${sk} longest-option rate`
        ).toBeLessThan(0.4);
        expect(
          longStats.bySkill[sk].dominantLongestRate,
          `${exam.cefr} ${sk} dominant-longest rate`
        ).toBeLessThanOrEqual(0.3);
        expect(
          shortStats.bySkill[sk].uniqueShortestRate,
          `${exam.cefr} ${sk} unique-shortest rate`
        ).toBeLessThan(0.4);
        expect(
          shortStats.bySkill[sk].shortestCorrectRate,
          `${exam.cefr} ${sk} shortest-option rate`
        ).toBeLessThan(0.4);
        expect(
          shortStats.bySkill[sk].dominantShortestRate,
          `${exam.cefr} ${sk} dominant-shortest rate`
        ).toBeLessThanOrEqual(0.3);
      }
    }
  });
});
