import { describe, expect, it } from "vitest";
import type { Exercise } from "@aleng/content";
import {
  gradeExercise,
  normalizeAnswer,
  shuffleChoiceOptions,
} from "../src/graders/index.js";

describe("normalizeAnswer", () => {
  it("normalizes whitespace, case, smart apostrophes, and trailing punctuation", () => {
    expect(normalizeAnswer("  How’s   it going?! ")).toBe("how's it going");
  });
});

describe("gradeExercise", () => {
  it("grades multiple_choice and listen_select by index", () => {
    const mc: Exercise = {
      id: "ex1",
      kind: "multiple_choice",
      promptSq: "Zgjidh:",
      options: ["A", "B"],
      correctIndex: 1,
      explanationSq: "Sepse po.",
      errorTags: [],
    };
    expect(gradeExercise(mc, 1).correct).toBe(true);
    expect(gradeExercise(mc, 0).correct).toBe(false);

    const ls: Exercise = {
      id: "ex2",
      kind: "listen_select",
      promptSq: "Dëgjo:",
      audioTextEn: "Hello",
      options: ["Tung", "Mirupafshim"],
      correctIndex: 0,
      explanationSq: "Hello = Tung.",
      errorTags: [],
    };
    expect(gradeExercise(ls, 0).correct).toBe(true);
    expect(gradeExercise(ls, "Tung").correct).toBe(true);
    expect(gradeExercise(ls, "Mirupafshim").correct).toBe(false);
  });

  it("grades shuffled multiple_choice and listen_select accurately regardless of displayed order", () => {
    const mc: Exercise = {
      id: "ex-shuffle-mc",
      kind: "multiple_choice",
      promptSq: "Çfarë do të thotë 'library'?",
      options: ["Librari", "Bibliotekë", "Shkollë", "Kafene"],
      correctIndex: 1,
      explanationSq: "Library = bibliotekë.",
      errorTags: ["ALB_FALSE_FRIEND"],
    };

    for (let attempt = 1; attempt <= 6; attempt++) {
      const shuffled = shuffleChoiceOptions(mc.options, `${mc.id}:${attempt}`);
      expect(shuffled).toHaveLength(4);
      const correctDisplayItem = shuffled.find(
        (item) => item.originalIndex === mc.correctIndex
      )!;
      const wrongDisplayItem = shuffled.find(
        (item) => item.originalIndex !== mc.correctIndex
      )!;

      // Grading by selected option text works regardless of display position
      expect(gradeExercise(mc, correctDisplayItem.text).correct).toBe(true);
      expect(gradeExercise(mc, wrongDisplayItem.text).correct).toBe(false);
      // Grading by mapped originalIndex also works
      expect(gradeExercise(mc, correctDisplayItem.originalIndex).correct).toBe(
        true
      );
      expect(gradeExercise(mc, wrongDisplayItem.originalIndex).correct).toBe(
        false
      );
    }
  });

  it("grades translations, word_bank, reorder_sentence, and fill_blank with normalization & alternates", () => {
    const trSqEn: Exercise = {
      id: "ex3",
      kind: "translate_sq_en",
      promptSq: "Jam nga Prishtina.",
      acceptedEn: ["I am from Prishtina", "I'm from Prishtina"],
      explanationSq: "Duhet I.",
      errorTags: ["ALB_SUBJECT_DROP"],
    };
    expect(gradeExercise(trSqEn, "  i’m from prishtina! ").correct).toBe(true);
    expect(gradeExercise(trSqEn, "am from prishtina").correct).toBe(false);

    const wb: Exercise = {
      id: "ex4",
      kind: "word_bank",
      promptSq: "Formo:",
      tokens: ["I", "am", "a", "student"],
      acceptedEn: ["I am a student"],
      explanationSq: "Me a.",
      errorTags: ["ALB_ARTICLE_OMISSION"],
    };
    expect(gradeExercise(wb, ["I", "am", "a", "student"]).correct).toBe(true);

    const reorder: Exercise = {
      id: "ex5",
      kind: "reorder_sentence",
      promptSq: "Rendit:",
      tokens: ["my", "You", "are", "friend"],
      acceptedEn: ["You are my friend"],
      explanationSq: "SVO.",
      errorTags: ["ALB_WORD_ORDER"],
    };
    expect(gradeExercise(reorder, "you are my friend.").correct).toBe(true);

    const fb: Exercise = {
      id: "ex6",
      kind: "fill_blank",
      promptSq: "Plotëso:",
      sentenceWithBlank: "She ___ happy.",
      accepted: ["is"],
      explanationSq: "she is",
      errorTags: [],
    };
    expect(gradeExercise(fb, " IS ").correct).toBe(true);

    const trEnSq: Exercise = {
      id: "ex7",
      kind: "translate_en_sq",
      promptEn: "Take care!",
      acceptedSq: ["Kujdesu për veten"],
      explanationSq: "Take care.",
      errorTags: [],
    };
    expect(gradeExercise(trEnSq, "kujdesu për veten!").correct).toBe(true);
  });

  it("grades match_pairs partially and completely", () => {
    const mp: Exercise = {
      id: "ex8",
      kind: "match_pairs",
      promptSq: "Lidh:",
      pairs: [
        { id: "p1", en: "please", sq: "ju lutem" },
        { id: "p2", en: "sorry", sq: "më fal" },
      ],
      explanationSq: "Mirësjellje.",
      errorTags: [],
    };

    const full = gradeExercise(mp, { p1: "Ju lutem", p2: "Më fal" });
    expect(full.correct).toBe(true);
    expect(full.score).toBe(1);

    const partial = gradeExercise(mp, { p1: "Ju lutem", p2: "gabim" });
    expect(partial.correct).toBe(false);
    expect(partial.score).toBe(0.5);
  });

  it("supports Albanian diacritic folding, English contractions, and single-typo tolerance while rejecting grammar errors", () => {
    const sqEx: Exercise = {
      id: "tol-sq",
      kind: "translate_en_sq",
      promptEn: "Nice to meet you.",
      acceptedSq: ["Gëzohem që u njohëm"],
      explanationSq: "Shqip me ë.",
      errorTags: [],
    };
    const sqFold = gradeExercise(sqEx, "Gezohem qe u njohem");
    expect(sqFold.correct).toBe(true);
    expect(sqFold.almostCorrect).toBe(true);

    const enEx: Exercise = {
      id: "tol-en",
      kind: "translate_sq_en",
      promptSq: "Jam mësues.",
      acceptedEn: ["I am a teacher"],
      explanationSq: "Me I dhe a.",
      errorTags: ["ALB_SUBJECT_DROP", "ALB_ARTICLE_OMISSION"],
    };
    const contraction = gradeExercise(enEx, "I'm a teacher");
    expect(contraction.correct).toBe(true);
    expect(contraction.almostCorrect).toBeFalsy();

    const droppedApostrophe = gradeExercise(enEx, "Im a teacher");
    expect(droppedApostrophe.correct).toBe(true);
    expect(droppedApostrophe.almostCorrect).toBe(true);

    const typo = gradeExercise(enEx, "I am a techr");
    expect(typo.correct).toBe(false);

    const oneTypo = gradeExercise(enEx, "I am a teachr");
    expect(oneTypo.correct).toBe(true);
    expect(oneTypo.almostCorrect).toBe(true);

    // Real Albanian contrast errors must still fail
    expect(gradeExercise(enEx, "am a teacher").correct).toBe(false);
    expect(gradeExercise(enEx, "I am teacher").correct).toBe(false);
  });
});
