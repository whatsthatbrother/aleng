import { describe, expect, it } from "vitest";
import { evaluateWritingSubmission } from "../src/writing";

describe("evaluateWritingSubmission", () => {
  it("flags common Albanian-speaker errors in English writing", () => {
    const res = evaluateWritingSubmission({
      text: "Am Ardit. I have 25 years and i can to speak English in Monday.",
      minWords: 12,
      requiredKeywords: ["name", "Tirana"],
    });

    const codes = res.issues.map((i) => i.code);
    expect(codes).toContain("ALB_SUBJECT_DROP");
    expect(codes).toContain("ALB_FALSE_FRIEND_AGE");
    expect(codes).toContain("ALB_CAN_TO");
    expect(codes).toContain("ALB_PREPOSITION_DAY");
    expect(codes).toContain("CAPITAL_I");
    expect(res.missingKeywords).toEqual(["name", "Tirana"]);
  });

  it("gives high score and no issues for clean target writing", () => {
    const res = evaluateWritingSubmission({
      text: "Hello! My name is Ardit and I am from Tirana. I am a software engineer and I am 25 years old.",
      minWords: 15,
      requiredKeywords: ["name", "Tirana", "am"],
    });

    expect(res.issues).toHaveLength(0);
    expect(res.matchedKeywords).toEqual(["name", "Tirana", "am"]);
    expect(res.score).toBe(1);
  });
});
