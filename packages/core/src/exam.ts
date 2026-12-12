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

export interface ExamQuestionRef {
  id: string;
  skill: ExamObjectiveSkill;
  passageId?: string;
  options: readonly unknown[];
}

export interface SelectFinalExamQuestionsInput<T extends ExamQuestionRef> {
  questions: readonly T[];
  questionsPerAttempt?: number;
  minPerSkill?: Partial<Record<ExamObjectiveSkill, number>>;
  rng?: () => number;
}

export interface SelectedFinalExamPayload<T extends ExamQuestionRef> {
  selectedQuestions: T[];
  questionIds: string[];
  optionOrders: Record<string, number[]>;
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

/**
 * Randomly selects a balanced subset of final-exam questions from the bank,
 * guaranteeing minimum coverage per objective skill and shuffling option orders.
 */
export function selectFinalExamQuestions<T extends ExamQuestionRef>(
  input: SelectFinalExamQuestionsInput<T>
): SelectedFinalExamPayload<T> {
  const rng = input.rng ?? Math.random;
  const targetCount = Math.min(
    input.questions.length,
    Math.max(1, input.questionsPerAttempt ?? 20)
  );
  const skills: ExamObjectiveSkill[] = [
    "vocab",
    "grammar",
    "reading",
    "listening",
  ];
  const minPerSkill: Record<ExamObjectiveSkill, number> = {
    vocab: input.minPerSkill?.vocab ?? 5,
    grammar: input.minPerSkill?.grammar ?? 5,
    reading: input.minPerSkill?.reading ?? 5,
    listening: input.minPerSkill?.listening ?? 5,
  };

  const picked = new Map<string, T>();

  for (const skill of skills) {
    if (skill === "reading") {
      const readingPool = input.questions.filter((q) => q.skill === "reading");
      const byPassage = new Map<string, T[]>();
      for (const q of readingPool) {
        const key = q.passageId ?? "__default__";
        const list = byPassage.get(key) ?? [];
        list.push(q);
        byPassage.set(key, list);
      }
      const passageKeys = shuffleWithRng(Array.from(byPassage.keys()), rng);
      const needed = Math.min(minPerSkill.reading, readingPool.length);
      let taken = 0;
      for (const pKey of passageKeys) {
        if (taken >= needed || picked.size >= targetCount) break;
        const group = shuffleWithRng(byPassage.get(pKey) ?? [], rng);
        for (const q of group) {
          if (taken >= needed || picked.size >= targetCount) break;
          picked.set(q.id, q);
          taken++;
        }
      }
      continue;
    }

    const pool = shuffleWithRng(
      input.questions.filter((q) => q.skill === skill),
      rng
    );
    const needed = Math.min(minPerSkill[skill], pool.length);
    for (let i = 0; i < needed && picked.size < targetCount; i++) {
      const q = pool[i]!;
      picked.set(q.id, q);
    }
  }

  if (picked.size < targetCount) {
    const remaining = shuffleWithRng(
      input.questions.filter((q) => !picked.has(q.id)),
      rng
    );
    for (const q of remaining) {
      if (picked.size >= targetCount) break;
      picked.set(q.id, q);
    }
  }

  const selectedQuestions = shuffleWithRng(Array.from(picked.values()), rng);
  const questionIds = selectedQuestions.map((q) => q.id);
  const optionOrders: Record<string, number[]> = {};
  for (const q of selectedQuestions) {
    const indices = q.options.map((_, idx) => idx);
    optionOrders[q.id] = shuffleWithRng(indices, rng);
  }

  return { selectedQuestions, questionIds, optionOrders };
}

export interface LongestOptionBiasStats {
  total: number;
  longestCorrectCount: number;
  longestCorrectRate: number;
  dominantLongestCount: number;
  dominantLongestRate: number;
  bySkill: Record<
    ExamObjectiveSkill,
    {
      total: number;
      longestCorrectCount: number;
      longestCorrectRate: number;
      dominantLongestCount: number;
      dominantLongestRate: number;
    }
  >;
}

/**
 * Measures how often the "pick the longest option" heuristic gets the right answer,
 * both strictly (longest option — tie broken by first max) and dominantly (>20% longer than 2nd longest).
 */
export function evaluateLongestOptionStrategy(
  questions: ReadonlyArray<{
    skill: ExamObjectiveSkill;
    options: readonly string[];
    correctIndex: number;
  }>
): LongestOptionBiasStats {
  const skills: ExamObjectiveSkill[] = [
    "vocab",
    "grammar",
    "reading",
    "listening",
  ];
  const bySkill = Object.fromEntries(
    skills.map((sk) => [
      sk,
      {
        total: 0,
        longestCorrectCount: 0,
        longestCorrectRate: 0,
        dominantLongestCount: 0,
        dominantLongestRate: 0,
      },
    ])
  ) as LongestOptionBiasStats["bySkill"];

  let longestCorrectCount = 0;
  let dominantLongestCount = 0;

  for (const q of questions) {
    const lengths = q.options.map((o) => o.trim().length);
    const maxLen = Math.max(...lengths);
    const correctLen = lengths[q.correctIndex] ?? 0;
    const isLongest = correctLen === maxLen;
    const otherLengths = lengths.filter((_, i) => i !== q.correctIndex);
    const secondMax = otherLengths.length > 0 ? Math.max(...otherLengths) : 0;
    const isDominantLongest = isLongest && correctLen > secondMax * 1.2;

    const bucket = bySkill[q.skill];
    bucket.total += 1;
    if (isLongest) {
      longestCorrectCount += 1;
      bucket.longestCorrectCount += 1;
    }
    if (isDominantLongest) {
      dominantLongestCount += 1;
      bucket.dominantLongestCount += 1;
    }
  }

  for (const sk of skills) {
    const b = bySkill[sk];
    b.longestCorrectRate = b.total > 0 ? b.longestCorrectCount / b.total : 0;
    b.dominantLongestRate = b.total > 0 ? b.dominantLongestCount / b.total : 0;
  }

  const total = questions.length;
  return {
    total,
    longestCorrectCount,
    longestCorrectRate: total > 0 ? longestCorrectCount / total : 0,
    dominantLongestCount,
    dominantLongestRate: total > 0 ? dominantLongestCount / total : 0,
    bySkill,
  };
}
