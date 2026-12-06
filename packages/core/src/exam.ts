export type ExamCefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type ExamObjectiveSkill = "vocab" | "grammar" | "reading" | "listening";
export type FinalExamSkill = ExamObjectiveSkill | "writing";
export type ExamGradeSq = "Shkëlqyeshëm" | "Shumë mirë" | "Kaloi" | "Nuk kaloi";

export interface FinalExamAnswerItem {
  skill: ExamObjectiveSkill;
  correct: boolean;
}

export interface FinalExamScoreInput {
  cefr: ExamCefr;
  passingScore?: number;
  objectiveAnswers: FinalExamAnswerItem[];
  writingScore: number;
}

export interface FinalExamResult {
  cefr: ExamCefr;
  nextCefr: ExamCefr | null;
  overallScore: number;
  passingScore: number;
  passed: boolean;
  gradeSq: ExamGradeSq;
  perSkillScores: Record<FinalExamSkill, number>;
  weakestSkill: FinalExamSkill;
  feedbackSq: string;
}

const CEFR_ORDER: ExamCefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
const SKILL_ORDER: FinalExamSkill[] = [
  "vocab",
  "grammar",
  "reading",
  "listening",
  "writing",
];

const SKILL_LABEL_SQ: Record<FinalExamSkill, string> = {
  vocab: "Fjalori",
  grammar: "Gramatika",
  reading: "Leximi",
  listening: "Dëgjimi",
  writing: "Shkrimi",
};

/**
 * Returns the next CEFR level after passing the given level exam, or null after C2.
 */
export function getNextCefrLevel(cefr: ExamCefr): ExamCefr | null {
  const idx = CEFR_ORDER.indexOf(cefr);
  if (idx < 0 || idx >= CEFR_ORDER.length - 1) return null;
  return CEFR_ORDER[idx + 1] ?? null;
}

/**
 * Returns true when candidate CEFR rank strictly exceeds the current CEFR rank.
 */
export function isHigherCefr(candidate: ExamCefr, current: ExamCefr): boolean {
  return CEFR_ORDER.indexOf(candidate) > CEFR_ORDER.indexOf(current);
}

/**
 * Scores a 5-skill CEFR final exam across vocab, grammar, reading, listening, and writing.
 */
export function scoreFinalExam(input: FinalExamScoreInput): FinalExamResult {
  const objectiveSkills: ExamObjectiveSkill[] = [
    "vocab",
    "grammar",
    "reading",
    "listening",
  ];
  const clampedWriting = Number(
    Math.min(1, Math.max(0, input.writingScore)).toFixed(2)
  );

  const perSkillScores: Record<FinalExamSkill, number> = {
    vocab: 0,
    grammar: 0,
    reading: 0,
    listening: 0,
    writing: clampedWriting,
  };

  for (const skill of objectiveSkills) {
    const items = input.objectiveAnswers.filter((a) => a.skill === skill);
    if (items.length > 0) {
      const ok = items.filter((a) => a.correct).length;
      perSkillScores[skill] = Number((ok / items.length).toFixed(2));
    }
  }

  const totalScore = SKILL_ORDER.reduce(
    (sum, sk) => sum + perSkillScores[sk],
    0
  );
  const overallScore = Number((totalScore / SKILL_ORDER.length).toFixed(2));
  const passingScore = input.passingScore ?? 0.75;
  const passed = overallScore >= passingScore;

  let gradeSq: ExamGradeSq = "Nuk kaloi";
  if (overallScore >= 0.9) {
    gradeSq = "Shkëlqyeshëm";
  } else if (overallScore >= 0.8) {
    gradeSq = "Shumë mirë";
  } else if (passed) {
    gradeSq = "Kaloi";
  }

  let weakestSkill: FinalExamSkill = SKILL_ORDER[0]!;
  let weakestValue = perSkillScores[weakestSkill];
  for (const sk of SKILL_ORDER) {
    if (perSkillScores[sk] < weakestValue) {
      weakestValue = perSkillScores[sk];
      weakestSkill = sk;
    }
  }

  const nextCefr = getNextCefrLevel(input.cefr);
  const pct = Math.round(overallScore * 100);
  const passPct = Math.round(passingScore * 100);

  const feedbackSq = passed
    ? nextCefr
      ? `Urime! Kalove Provimin Final ${input.cefr} me ${pct}% (${gradeSq}). Tani mund të kalosh me besim te niveli ${nextCefr}.`
      : `Arritje e jashtëzakonshme! Zotërove Provimin Final ${input.cefr} me ${pct}% (${gradeSq}) — ke kompletuar të gjithë kurrikulën AlEng A1–C2.`
    : `Rezultati yt është ${pct}% (pragu i kalimit: ${passPct}%). Fokuso pak përsëritje te "${SKILL_LABEL_SQ[weakestSkill]}" dhe provoje sërish provimin!`;

  return {
    cefr: input.cefr,
    nextCefr,
    overallScore,
    passingScore,
    passed,
    gradeSq,
    perSkillScores,
    weakestSkill,
    feedbackSq,
  };
}
