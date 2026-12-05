import { describe, expect, it } from "vitest";
import { updateStreak } from "../src/streak.js";

describe("updateStreak", () => {
  it("starts a streak when lastActiveDate is null", () => {
    const res = updateStreak(
      { current: 0, longest: 0, lastActiveDate: null, freezes: 1 },
      "2026-12-05"
    );
    expect(res).toEqual({
      current: 1,
      longest: 1,
      lastActiveDate: "2026-12-05",
      freezes: 1,
      status: "started",
    });
  });

  it("keeps streak unchanged on the same day", () => {
    const res = updateStreak(
      { current: 4, longest: 7, lastActiveDate: "2026-12-05", freezes: 1 },
      "2026-12-05"
    );
    expect(res.status).toBe("same_day");
    expect(res.current).toBe(4);
  });

  it("extends streak on consecutive day and updates longest", () => {
    const res = updateStreak(
      { current: 4, longest: 4, lastActiveDate: "2026-12-05", freezes: 0 },
      "2026-12-06"
    );
    expect(res).toEqual({
      current: 5,
      longest: 5,
      lastActiveDate: "2026-12-06",
      freezes: 0,
      status: "extended",
    });
  });

  it("consumes freeze when missing days are covered by available freezes", () => {
    const res = updateStreak(
      { current: 5, longest: 10, lastActiveDate: "2026-12-01", freezes: 2 },
      "2026-12-03"
    );
    expect(res).toEqual({
      current: 6,
      longest: 10,
      lastActiveDate: "2026-12-03",
      freezes: 1,
      status: "frozen",
    });
  });

  it("resets streak when gap exceeds freezes", () => {
    const res = updateStreak(
      { current: 6, longest: 10, lastActiveDate: "2026-12-01", freezes: 1 },
      "2026-12-05"
    );
    expect(res).toEqual({
      current: 1,
      longest: 10,
      lastActiveDate: "2026-12-05",
      freezes: 1,
      status: "reset",
    });
  });
});
