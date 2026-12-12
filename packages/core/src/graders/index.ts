import type { ErrorTag, Exercise } from "@aleng/content";
import {
  expandEnglishContractions,
  foldAlbanianDiacritics,
  hasDroppedContractionApostrophe,
  levenshteinDistance,
  normalizeAnswer,
} from "./normalize";

export interface GradeResult {
  correct: boolean;
  score: number;
  expected: unknown;
  errorTags: ErrorTag[];
  explanationSq: string;
  almostCorrect?: boolean;
  typoNoticeSq?: string;
}

function asTokenString(answer: unknown): string {
  if (Array.isArray(answer)) {
    return answer.map(String).join(" ");
  }
  return typeof answer === "string" ? answer : String(answer ?? "");
}

function wordCount(str: string): number {
  const trimmed = str.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function matchAccepted(
  answer: unknown,
  accepted: string[],
  mode: "en" | "sq"
): { matched: boolean; almostCorrect: boolean; bestCandidate?: string } {
  const normalizedUser = normalizeAnswer(asTokenString(answer));
  if (!normalizedUser) {
    return { matched: false, almostCorrect: false };
  }

  for (const candidate of accepted) {
    if (normalizeAnswer(candidate) === normalizedUser) {
      return { matched: true, almostCorrect: false };
    }
  }

  if (mode === "en") {
    const expandedUser = expandEnglishContractions(normalizedUser);
    const droppedApos = hasDroppedContractionApostrophe(normalizedUser);

    for (const candidate of accepted) {
      const expandedCandidate = expandEnglishContractions(candidate);
      if (expandedUser === expandedCandidate) {
        return {
          matched: true,
          almostCorrect: droppedApos,
          bestCandidate: droppedApos ? candidate : undefined,
        };
      }
    }

    const userWords = wordCount(expandedUser);
    for (const candidate of accepted) {
      const expandedCandidate = expandEnglishContractions(candidate);
      if (
        expandedUser.length >= 5 &&
        expandedCandidate.length >= 5 &&
        userWords === wordCount(expandedCandidate) &&
        levenshteinDistance(expandedUser, expandedCandidate) === 1
      ) {
        return {
          matched: true,
          almostCorrect: true,
          bestCandidate: candidate,
        };
      }
    }
  } else {
    const foldedUser = foldAlbanianDiacritics(normalizedUser);
    for (const candidate of accepted) {
      if (foldedUser === foldAlbanianDiacritics(candidate)) {
        return {
          matched: true,
          almostCorrect: true,
          bestCandidate: candidate,
        };
      }
    }

    const userWords = wordCount(foldedUser);
    for (const candidate of accepted) {
      const foldedCandidate = foldAlbanianDiacritics(candidate);
      if (
        foldedUser.length >= 5 &&
        foldedCandidate.length >= 5 &&
        userWords === wordCount(foldedCandidate) &&
        levenshteinDistance(foldedUser, foldedCandidate) === 1
      ) {
        return {
          matched: true,
          almostCorrect: true,
          bestCandidate: candidate,
        };
      }
    }
  }

  return { matched: false, almostCorrect: false };
}

function buildAlmostFields(match: {
  almostCorrect: boolean;
  bestCandidate?: string;
}): { almostCorrect?: boolean; typoNoticeSq?: string } {
  if (!match.almostCorrect || !match.bestCandidate) {
    return {};
  }
  return {
    almostCorrect: true,
    typoNoticeSq: `Pothuajse e saktë! Forma e saktë me drejtshkrim të plotë: "${match.bestCandidate}".`,
  };
}

export interface ShuffledChoiceOption {
  text: string;
  originalIndex: number;
}

/**
 * Deterministically shuffles multiple-choice/listen-select options for a given seed
 * (e.g. `${exercise.id}:${attempt}`) while preserving each option's original index.
 */
export function shuffleChoiceOptions(
  options: readonly string[],
  seedStr: string
): ShuffledChoiceOption[] {
  const arr: ShuffledChoiceOption[] = options.map((text, originalIndex) => ({
    text,
    originalIndex,
  }));
  let seed = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    seed ^= seedStr.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const nextRand = () => {
    seed += 0x6d2b79f5;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

export function gradeExercise(
  exercise: Exercise,
  userAnswer: unknown
): GradeResult {
  const base = {
    errorTags: exercise.errorTags,
    explanationSq: exercise.explanationSq,
  };

  switch (exercise.kind) {
    case "multiple_choice":
    case "listen_select": {
      const expectedText = (exercise.options[exercise.correctIndex] ?? "").trim();
      let correct = false;
      if (typeof userAnswer === "number") {
        correct = userAnswer === exercise.correctIndex;
      } else if (typeof userAnswer === "string") {
        correct = userAnswer.trim() === expectedText;
      }
      return {
        ...base,
        correct,
        score: correct ? 1 : 0,
        expected: exercise.correctIndex,
      };
    }

    case "translate_sq_en":
    case "word_bank":
    case "reorder_sentence": {
      const match = matchAccepted(userAnswer, exercise.acceptedEn, "en");
      return {
        ...base,
        correct: match.matched,
        score: match.matched ? 1 : 0,
        expected: exercise.acceptedEn[0],
        ...buildAlmostFields(match),
      };
    }

    case "translate_en_sq": {
      const match = matchAccepted(userAnswer, exercise.acceptedSq, "sq");
      return {
        ...base,
        correct: match.matched,
        score: match.matched ? 1 : 0,
        expected: exercise.acceptedSq[0],
        ...buildAlmostFields(match),
      };
    }

    case "fill_blank": {
      const match = matchAccepted(userAnswer, exercise.accepted, "en");
      return {
        ...base,
        correct: match.matched,
        score: match.matched ? 1 : 0,
        expected: exercise.accepted[0],
        ...buildAlmostFields(match),
      };
    }

    case "match_pairs": {
      const mapping =
        userAnswer && typeof userAnswer === "object" && !Array.isArray(userAnswer)
          ? (userAnswer as Record<string, string>)
          : {};

      let matched = 0;
      for (const pair of exercise.pairs) {
        const userSq = mapping[pair.id];
        if (
          typeof userSq === "string" &&
          normalizeAnswer(userSq) === normalizeAnswer(pair.sq)
        ) {
          matched += 1;
        }
      }

      const total = exercise.pairs.length;
      const score = total > 0 ? matched / total : 0;
      return {
        ...base,
        correct: matched === total,
        score,
        expected: Object.fromEntries(exercise.pairs.map((p) => [p.id, p.sq])),
      };
    }
  }
}

export {
  expandEnglishContractions,
  foldAlbanianDiacritics,
  levenshteinDistance,
  normalizeAnswer,
};
