import type { ErrorTag, Exercise } from "@aleng/content";
import { normalizeAnswer } from "./normalize";

export interface GradeResult {
  correct: boolean;
  score: number;
  expected: unknown;
  errorTags: ErrorTag[];
  explanationSq: string;
}

function asTokenString(answer: unknown): string {
  if (Array.isArray(answer)) {
    return answer.map(String).join(" ");
  }
  return typeof answer === "string" ? answer : String(answer ?? "");
}

function matchesAnyAccepted(answer: unknown, accepted: string[]): boolean {
  const normalizedUser = normalizeAnswer(asTokenString(answer));
  if (!normalizedUser) return false;
  return accepted.some((candidate) => normalizeAnswer(candidate) === normalizedUser);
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
      const correct = userAnswer === exercise.correctIndex;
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
      const correct = matchesAnyAccepted(userAnswer, exercise.acceptedEn);
      return {
        ...base,
        correct,
        score: correct ? 1 : 0,
        expected: exercise.acceptedEn[0],
      };
    }

    case "translate_en_sq": {
      const correct = matchesAnyAccepted(userAnswer, exercise.acceptedSq);
      return {
        ...base,
        correct,
        score: correct ? 1 : 0,
        expected: exercise.acceptedSq[0],
      };
    }

    case "fill_blank": {
      const correct = matchesAnyAccepted(userAnswer, exercise.accepted);
      return {
        ...base,
        correct,
        score: correct ? 1 : 0,
        expected: exercise.accepted[0],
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

export { normalizeAnswer };
