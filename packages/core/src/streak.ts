export interface StreakState {
  current: number;
  longest: number;
  lastActiveDate: string | null;
  freezes: number;
}

export interface StreakUpdateResult extends StreakState {
  status: "started" | "same_day" | "extended" | "frozen" | "reset";
}

function parseIsoDateUtc(isoDate: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    throw new Error(`Invalid ISO date "${isoDate}". Expected YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return Date.UTC(year, month, day);
}

const MS_PER_DAY = 86_400_000;

export function updateStreak(
  state: StreakState,
  todayISODate: string
): StreakUpdateResult {
  const todayMs = parseIsoDateUtc(todayISODate);

  if (!state.lastActiveDate) {
    return {
      current: 1,
      longest: Math.max(state.longest, 1),
      lastActiveDate: todayISODate,
      freezes: state.freezes,
      status: "started",
    };
  }

  const lastMs = parseIsoDateUtc(state.lastActiveDate);
  const diffDays = Math.round((todayMs - lastMs) / MS_PER_DAY);

  if (diffDays <= 0) {
    return {
      ...state,
      status: "same_day",
    };
  }

  if (diffDays === 1) {
    const nextCurrent = state.current + 1;
    return {
      current: nextCurrent,
      longest: Math.max(state.longest, nextCurrent),
      lastActiveDate: todayISODate,
      freezes: state.freezes,
      status: "extended",
    };
  }

  const missedDays = diffDays - 1;
  if (state.freezes >= missedDays) {
    const nextCurrent = state.current + 1;
    return {
      current: nextCurrent,
      longest: Math.max(state.longest, nextCurrent),
      lastActiveDate: todayISODate,
      freezes: state.freezes - missedDays,
      status: "frozen",
    };
  }

  return {
    current: 1,
    longest: Math.max(state.longest, 1),
    lastActiveDate: todayISODate,
    freezes: state.freezes,
    status: "reset",
  };
}
