import { describe, expect, it } from "vitest";
import { Rating, State, newCard, reviewCard } from "../src/srs.js";

describe("srs (FSRS wrapper)", () => {
  it("creates a new card in State.New due at creation time", () => {
    const now = new Date("2026-12-05T12:00:00Z");
    const card = newCard(now);

    expect(card.state).toBe(State.New);
    expect(card.reps).toBe(0);
    expect(card.due.toISOString()).toBe(now.toISOString());
  });

  it("schedules a card forward on Good vs Again", () => {
    const now = new Date("2026-12-05T12:00:00Z");
    const card = newCard(now);

    const goodRes = reviewCard(card, Rating.Good, now);
    const easyRes = reviewCard(card, Rating.Easy, now);

    expect(goodRes.card.reps).toBe(1);
    expect(goodRes.card.due.getTime()).toBeGreaterThan(now.getTime());
    expect(easyRes.card.due.getTime()).toBeGreaterThan(
      goodRes.card.due.getTime()
    );
    expect(goodRes.log.rating).toBe(Rating.Good);
  });
});
