export interface LeagueTierDef {
  id: string;
  tier: number;
  nameSq: string;
  minWeeklyXp: number;
}

export const LEAGUE_TIERS: LeagueTierDef[] = [
  { id: "league-bronze", tier: 1, nameSq: "Liga e Bronzit", minWeeklyXp: 0 },
  { id: "league-silver", tier: 2, nameSq: "Liga e Argjendtë", minWeeklyXp: 100 },
  { id: "league-gold", tier: 3, nameSq: "Liga e Artë", minWeeklyXp: 250 },
  { id: "league-emerald", tier: 4, nameSq: "Liga e Smeraldit", minWeeklyXp: 500 },
  { id: "league-diamond", tier: 5, nameSq: "Liga e Diamantit", minWeeklyXp: 900 },
];

export interface LeagueParticipant {
  id: string;
  displayName: string;
  weeklyXp: number;
  isSelf: boolean;
  rank: number;
  inPromotionZone: boolean;
}

export interface WeeklyLeagueSummary {
  weekKey: string;
  tier: LeagueTierDef;
  nextTier: LeagueTierDef | null;
  weeklyXp: number;
  xpToNextTier: number;
  progressPercent: number;
  leaderboard: LeagueParticipant[];
}

/**
 * Returns the UTC ISO week key ("YYYY-Www") for a YYYY-MM-DD date string.
 */
export function getIsoWeekKey(isoDate: string): string {
  const parts = isoDate.slice(0, 10).split("-").map(Number);
  const year = parts[0] || 2026;
  const month = (parts[1] || 1) - 1;
  const day = parts[2] || 1;
  const date = new Date(Date.UTC(year, month, day));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((date.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7
  );
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

/**
 * Returns the Monday..Sunday YYYY-MM-DD range containing the given ISO date.
 */
export function getWeekDateRange(isoDate: string): {
  startIso: string;
  endIso: string;
} {
  const parts = isoDate.slice(0, 10).split("-").map(Number);
  const year = parts[0] || 2026;
  const month = (parts[1] || 1) - 1;
  const day = parts[2] || 1;
  const monday = new Date(Date.UTC(year, month, day));
  const dayNum = monday.getUTCDay() || 7;
  monday.setUTCDate(monday.getUTCDate() - (dayNum - 1));
  const sunday = new Date(monday.getTime());
  sunday.setUTCDate(monday.getUTCDate() + 6);
  return {
    startIso: monday.toISOString().slice(0, 10),
    endIso: sunday.toISOString().slice(0, 10),
  };
}

const PEER_NAMES = [
  "Arta G.",
  "Driton K.",
  "Besa H.",
  "Kreshnik L.",
  "Valbona M.",
  "Ilir R.",
  "Teuta S.",
];

/**
 * Computes the learner's active weekly league tier, progression, and 8-learner cohort table.
 */
export function computeWeeklyLeague(input: {
  weeklyXp: number;
  displayName: string;
  weekKey: string;
}): WeeklyLeagueSummary {
  const safeXp = Math.max(0, Math.round(input.weeklyXp));

  let tier = LEAGUE_TIERS[0]!;
  for (const candidate of LEAGUE_TIERS) {
    if (safeXp >= candidate.minWeeklyXp) {
      tier = candidate;
    }
  }

  const nextTier =
    LEAGUE_TIERS.find((t) => t.tier === tier.tier + 1) ?? null;

  const xpToNextTier = nextTier
    ? Math.max(0, nextTier.minWeeklyXp - safeXp)
    : 0;

  let progressPercent = 100;
  if (nextTier) {
    const span = Math.max(1, nextTier.minWeeklyXp - tier.minWeeklyXp);
    progressPercent = Math.min(
      100,
      Math.max(0, Math.round(((safeXp - tier.minWeeklyXp) / span) * 100))
    );
  }

  const tierBase = tier.minWeeklyXp;
  const tierSpan = nextTier ? nextTier.minWeeklyXp - tier.minWeeklyXp : 320;
  const peerOffsets = [0.92, 0.78, 0.62, 0.48, 0.34, 0.22, 0.08];

  const rawEntries: Array<{ id: string; displayName: string; weeklyXp: number; isSelf: boolean }> = [
    {
      id: "self",
      displayName: input.displayName.trim() || "Nxënës",
      weeklyXp: safeXp,
      isSelf: true,
    },
    ...PEER_NAMES.map((name, idx) => ({
      id: `peer-${idx + 1}`,
      displayName: name,
      weeklyXp: Math.round(tierBase + tierSpan * peerOffsets[idx]!),
      isSelf: false,
    })),
  ];

  rawEntries.sort((a, b) => {
    if (b.weeklyXp !== a.weeklyXp) return b.weeklyXp - a.weeklyXp;
    if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
    return a.displayName.localeCompare(b.displayName);
  });

  const leaderboard: LeagueParticipant[] = rawEntries.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
    inPromotionZone: idx < 3,
  }));

  return {
    weekKey: input.weekKey,
    tier,
    nextTier,
    weeklyXp: safeXp,
    xpToNextTier,
    progressPercent,
    leaderboard,
  };
}
