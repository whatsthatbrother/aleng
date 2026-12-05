export interface LessonXpInput {
  baseXp: number;
  score: number;
  isReview?: boolean;
}

export interface LessonXpResult {
  baseEarned: number;
  perfectBonus: number;
  totalXp: number;
}

export function calculateLessonXp({
  baseXp,
  score,
  isReview = false,
}: LessonXpInput): LessonXpResult {
  const clampedScore = Math.max(0, Math.min(1, score));
  const multiplier = Math.max(0.5, clampedScore);
  const baseEarned = Math.round(baseXp * multiplier);
  const perfectBonus = clampedScore === 1 ? (isReview ? 2 : 5) : 0;

  return {
    baseEarned,
    perfectBonus,
    totalXp: baseEarned + perfectBonus,
  };
}
