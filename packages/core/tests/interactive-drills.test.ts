import { describe, expect, it } from "vitest";
import {
  estimateVocabularySize,
  gradeDictationAnswer,
  gradeNumberAnswer,
} from "../src/interactive-drills";

describe("gradeDictationAnswer", () => {
  it("scores exact match with punctuation and case differences at 100%", () => {
    const res = gradeDictationAnswer(
      "She didn't go to the office yesterday.",
      "she didn’t go to the office yesterday"
    );
    expect(res.accuracy).toBe(1);
    expect(res.matchedCount).toBe(7);
    expect(res.tokens.every((t) => t.status === "exact")).toBe(true);
  });

  it("marks single-letter typos in longer words or dropped apostrophes as close", () => {
    const res = gradeDictationAnswer(
      "I didn't receive the schedule.",
      "I didnt recieve the schedule"
    );
    expect(res.matchedCount).toBe(3);
    expect(res.closeCount).toBe(2);
    expect(res.accuracy).toBeCloseTo(0.88, 2);
  });

  it("handles missing and extra words accurately", () => {
    const res = gradeDictationAnswer(
      "The train leaves at eight.",
      "The fast train leaves eight"
    );
    expect(res.tokens.some((t) => t.status === "extra" && t.typed === "fast")).toBe(
      true
    );
    expect(res.tokens.some((t) => t.status === "missing" && t.expected === "at")).toBe(
      true
    );
    expect(res.accuracy).toBeGreaterThan(0.5);
    expect(res.accuracy).toBeLessThan(1);
  });
});

describe("gradeNumberAnswer", () => {
  it("matches normalized times, decimals with comma, currency symbols, and phones", () => {
    expect(gradeNumberAnswer(["7:45", "07:45"], "07:45").correct).toBe(true);
    expect(gradeNumberAnswer(["7:45", "07:45"], "7:45").correct).toBe(true);
    expect(gradeNumberAnswer(["14.50", "14.5"], "$14,50").correct).toBe(true);
    expect(gradeNumberAnswer(["8004263390"], "(800) 426-3390").correct).toBe(
      true
    );
    expect(gradeNumberAnswer(["May 15", "15 May"], "may 15").correct).toBe(true);
  });

  it("rejects mismatched numbers", () => {
    expect(gradeNumberAnswer(["7:45"], "7:54").correct).toBe(false);
    expect(gradeNumberAnswer(["5550142"], "5550143").correct).toBe(false);
    expect(gradeNumberAnswer(["24"], "").correct).toBe(false);
  });
});

describe("estimateVocabularySize", () => {
  it("estimates A1 beginner profile accurately", () => {
    const responses = [
      ...Array.from({ length: 8 }, () => ({ cefr: "A1" as const, known: true })),
      ...Array.from({ length: 8 }, () => ({ cefr: "A2" as const, known: false })),
      ...Array.from({ length: 8 }, () => ({ cefr: "B1" as const, known: false })),
      ...Array.from({ length: 8 }, () => ({ cefr: "B2" as const, known: false })),
      ...Array.from({ length: 8 }, () => ({ cefr: "C1" as const, known: false })),
      ...Array.from({ length: 8 }, () => ({ cefr: "C2" as const, known: false })),
    ];
    const res = estimateVocabularySize(responses);
    expect(res.estimatedWords).toBe(600);
    expect(res.estimatedCefr).toBe("A1");
    expect(res.totalKnown).toBe(8);
  });

  it("estimates B2 intermediate-high profile accurately", () => {
    const responses = [
      ...Array.from({ length: 8 }, () => ({ cefr: "A1" as const, known: true })),
      ...Array.from({ length: 8 }, () => ({ cefr: "A2" as const, known: true })),
      ...Array.from({ length: 8 }, () => ({ cefr: "B1" as const, known: true })),
      ...Array.from({ length: 4 }, () => ({ cefr: "B2" as const, known: true })),
      ...Array.from({ length: 4 }, () => ({ cefr: "B2" as const, known: false })),
      ...Array.from({ length: 8 }, () => ({ cefr: "C1" as const, known: false })),
      ...Array.from({ length: 8 }, () => ({ cefr: "C2" as const, known: false })),
    ];
    const res = estimateVocabularySize(responses);
    expect(res.estimatedWords).toBe(4250);
    expect(res.estimatedCefr).toBe("B2");
  });

  it("estimates C2 advanced mastery profile accurately", () => {
    const responses = (["A1", "A2", "B1", "B2", "C1", "C2"] as const).flatMap(
      (cefr) => Array.from({ length: 8 }, () => ({ cefr, known: true }))
    );
    const res = estimateVocabularySize(responses);
    expect(res.estimatedWords).toBe(14000);
    expect(res.estimatedCefr).toBe("C2");
  });
});
