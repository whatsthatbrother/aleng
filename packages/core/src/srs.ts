import {
  type Card,
  type CardInput,
  type Grade,
  Rating,
  type ReviewLog,
  State,
  createEmptyCard,
  fsrs,
} from "ts-fsrs";

const scheduler = fsrs({
  request_retention: 0.9,
  enable_fuzz: false,
});

export { Rating, State, type Card, type CardInput, type Grade, type ReviewLog };

export function newCard(now: Date = new Date()): Card {
  return createEmptyCard(now);
}

export function reviewCard(
  card: Card | CardInput,
  rating: Grade,
  now: Date = new Date()
): { card: Card; log: ReviewLog } {
  const result = scheduler.next(card, now, rating);
  return {
    card: result.card,
    log: result.log,
  };
}
