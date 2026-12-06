import { describe, expect, it } from "vitest";
import {
  computeWeeklyLeague,
  getIsoWeekKey,
  getWeekDateRange,
} from "../src/leagues";

describe("weekly leagues engine", () => {
  it("computes deterministic ISO week key and Monday-Sunday bounds", () => {
    expect(getIsoWeekKey("2026-12-06")).toBe("2026-W49");
    expect(getWeekDateRange("2026-12-06")).toEqual({
      startIso: "2026-11-30",
      endIso: "2026-12-06",
    });
  });

  it("maps weekly XP thresholds accurately from Bronze to Diamond", () => {
    expect(
      computeWeeklyLeague({
        weeklyXp: 40,
        displayName: "Ardit",
        weekKey: "2026-W49",
      }).tier.id
    ).toBe("league-bronze");

    const gold = computeWeeklyLeague({
      weeklyXp: 310,
      displayName: "Ardit",
      weekKey: "2026-W49",
    });
    expect(gold.tier.id).toBe("league-gold");
    expect(gold.nextTier?.id).toBe("league-emerald");
    expect(gold.xpToNextTier).toBe(190);

    const diamond = computeWeeklyLeague({
      weeklyXp: 1050,
      displayName: "Ardit",
      weekKey: "2026-W49",
    });
    expect(diamond.tier.id).toBe("league-diamond");
    expect(diamond.nextTier).toBeNull();
    expect(diamond.progressPercent).toBe(100);
  });

  it("places learner in a sorted 8-row leaderboard with top-3 promotion flags", () => {
    const res = computeWeeklyLeague({
      weeklyXp: 576,
      displayName: "Ardit",
      weekKey: "2026-W49",
    });
    expect(res.leaderboard).toHaveLength(8);
    expect(res.leaderboard.filter((r) => r.inPromotionZone)).toHaveLength(3);
    const selfRow = res.leaderboard.find((r) => r.isSelf);
    expect(selfRow).toBeDefined();
    expect(selfRow?.weeklyXp).toBe(576);
    for (let i = 1; i < res.leaderboard.length; i++) {
      expect(res.leaderboard[i - 1]!.weeklyXp).toBeGreaterThanOrEqual(
        res.leaderboard[i]!.weeklyXp
      );
    }
  });
});
