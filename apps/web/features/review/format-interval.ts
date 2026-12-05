import { Rating, State, reviewCard, type Grade } from "@aleng/core";
import type { SrsCardRecord } from "./types";

export function formatIntervalSq(dueDate: Date, now: Date): string {
  const diffMs = Math.max(0, dueDate.getTime() - now.getTime());
  const diffMinutes = Math.round(diffMs / 60_000);

  if (diffMinutes < 1) return "Tani";
  if (diffMinutes < 60) return `Pas ${diffMinutes} min`;

  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) {
    return diffHours === 1 ? "Pas 1 ore" : `Pas ${diffHours} orësh`;
  }

  const diffDays = Math.round(diffMs / 86_400_000);
  if (diffDays === 1) return "Pas 1 dite";
  return `Pas ${diffDays} ditësh`;
}

export function previewRatingIntervals(
  card: SrsCardRecord,
  now: Date = new Date()
): Record<Grade, string> {
  const input = {
    due: card.due,
    stability: card.stability,
    difficulty: card.difficulty,
    scheduled_days: card.scheduledDays,
    learning_steps: card.learningSteps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state as State,
    last_review: card.lastReview,
  };

  const ratings: Grade[] = [
    Rating.Again,
    Rating.Hard,
    Rating.Good,
    Rating.Easy,
  ];

  const result = {} as Record<Grade, string>;
  for (const r of ratings) {
    const next = reviewCard(input, r, now);
    result[r] = formatIntervalSq(next.card.due, now);
  }
  return result;
}
