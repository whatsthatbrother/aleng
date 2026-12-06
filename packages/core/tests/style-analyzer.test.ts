import { describe, expect, it } from "vitest";
import { analyzeWritingStyle, scoreIntlMiniExam } from "../src/style-analyzer";

describe("analyzeWritingStyle", () => {
  it("gives high clarity score and zero calques for crisp active prose", () => {
    const res = analyzeWritingStyle(
      "I walked to the quiet library this morning. I reviewed twenty flashcards before class. Clear habits improve fluency quickly."
    );
    expect(res.wordCount).toBe(19);
    expect(res.albanianCalques).toHaveLength(0);
    expect(res.longSentences).toHaveLength(0);
    expect(res.clarityScore).toBeGreaterThanOrEqual(90);
  });

  it("detects common BeLikeNative L1-Albanian calques accurately", () => {
    const res = analyzeWritingStyle(
      "I have 22 years old and I am agree with you. I like to make a photo and open the light in the same time."
    );
    expect(res.albanianCalques.length).toBeGreaterThanOrEqual(4);
    const matches = res.albanianCalques.map((c) => c.matched.toLowerCase());
    expect(matches.some((m) => m.includes("have 22 years"))).toBe(true);
    expect(matches.some((m) => m.includes("make a photo"))).toBe(true);
    expect(matches.some((m) => m.includes("open the light"))).toBe(true);
    expect(matches.some((m) => m.includes("in the same time"))).toBe(true);
  });

  it("flags long sentences, passive voice, and weak adverbs", () => {
    const res = analyzeWritingStyle(
      "The complex report was written very quickly by the manager who really wanted to finish everything before the massive international conference started in Berlin."
    );
    expect(res.longSentences).toHaveLength(1);
    expect(res.passiveVoices).toContain("was written");
    expect(res.weakAdverbs).toEqual(["very", "really"]);
    expect(res.clarityScore).toBeLessThan(85);
  });
});

describe("scoreIntlMiniExam", () => {
  it("computes IELTS 0.5-step bands between 4.0 and 9.0", () => {
    const high = scoreIntlMiniExam({
      examType: "IELTS",
      readingCorrect: 3,
      readingTotal: 3,
      listeningCorrect: 3,
      listeningTotal: 3,
      writingScore: 0.9,
    });
    expect(high.headlineScore).toBe("Band 9.0");
    expect(high.cefrEquivalent).toBe("C2");

    const mid = scoreIntlMiniExam({
      examType: "IELTS",
      readingCorrect: 2,
      readingTotal: 3,
      listeningCorrect: 2,
      listeningTotal: 3,
      writingScore: 0.6,
    });
    expect(mid.headlineScore).toMatch(/^Band [67]\.[05]$/);
    expect(mid.cefrEquivalent).toBe("B2");
  });

  it("computes TOEFL iBT scaled scores out of 120", () => {
    const res = scoreIntlMiniExam({
      examType: "TOEFL",
      readingCorrect: 3,
      readingTotal: 3,
      listeningCorrect: 2,
      listeningTotal: 3,
      writingScore: 0.85,
    });
    expect(res.headlineScore).toMatch(/^\d+ \/ 120$/);
    expect(res.readingLabel).toContain("30/30");
    expect(["B2", "C1", "C2"]).toContain(res.cefrEquivalent);
  });
});
