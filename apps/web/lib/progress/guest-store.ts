"use client";

import { useSyncExternalStore } from "react";
import {
  calculateLessonXp,
  updateStreak,
  type StreakState,
} from "@aleng/core";

export type AccentPref = "US" | "UK";
export type NativeDialect = "tosk" | "geg";
export type LearningGoal = "work" | "travel" | "study" | "diaspora";

export interface GuestLessonCompletion {
  bestScore: number;
  attempts: number;
  completedAt: string;
}

export interface GuestMistake {
  exerciseId: string;
  errorTag: string;
  createdAt: string;
}

export interface GuestPrefs {
  displayName: string;
  nativeDialect: NativeDialect;
  goal: LearningGoal;
  dailyGoalXp: number;
  accentPref: AccentPref;
}

export interface GuestState extends GuestPrefs {
  completedLessons: Record<string, GuestLessonCompletion>;
  totalXp: number;
  streak: StreakState;
  mistakes: GuestMistake[];
  srsItemIds: string[];
}

const STORAGE_KEY = "aleng_guest_state_v1";
const CHANGE_EVENT = "aleng:guest-state-changed";

export const DEFAULT_GUEST_STATE: GuestState = {
  displayName: "Mysafir",
  nativeDialect: "tosk",
  goal: "work",
  dailyGoalXp: 20,
  accentPref: "US",
  completedLessons: {},
  totalXp: 0,
  streak: {
    current: 0,
    longest: 0,
    lastActiveDate: null,
    freezes: 0,
  },
  mistakes: [],
  srsItemIds: [],
};

let cachedRaw: string | null | undefined;
let cachedSnapshot: GuestState = DEFAULT_GUEST_STATE;

function getLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getGuestState(): GuestState {
  if (typeof window === "undefined") {
    return DEFAULT_GUEST_STATE;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedSnapshot;
    }
    cachedRaw = raw;
    if (!raw) {
      cachedSnapshot = DEFAULT_GUEST_STATE;
      return cachedSnapshot;
    }
    const parsed = JSON.parse(raw) as Partial<GuestState>;
    cachedSnapshot = {
      ...DEFAULT_GUEST_STATE,
      ...parsed,
      streak: {
        ...DEFAULT_GUEST_STATE.streak,
        ...(parsed.streak ?? {}),
      },
      completedLessons: parsed.completedLessons ?? {},
      mistakes: parsed.mistakes ?? [],
      srsItemIds: parsed.srsItemIds ?? [],
    };
    return cachedSnapshot;
  } catch {
    return DEFAULT_GUEST_STATE;
  }
}

function writeGuestState(next: GuestState): GuestState {
  if (typeof window === "undefined") return next;
  const serialized = JSON.stringify(next);
  window.localStorage.setItem(STORAGE_KEY, serialized);
  cachedRaw = serialized;
  cachedSnapshot = next;
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return next;
}

export function saveGuestPrefs(prefs: Partial<GuestPrefs>): GuestState {
  const current = getGuestState();
  return writeGuestState({
    ...current,
    ...prefs,
  });
}

export interface RecordGuestLessonInput {
  lessonId: string;
  score: number;
  baseXp: number;
  mistakes?: Array<{ exerciseId: string; errorTag: string }>;
  srsItemIds?: string[];
}

export function recordGuestLessonCompletion(
  input: RecordGuestLessonInput
): { xpEarned: number; perfectBonus: number; streakCurrent: number } {
  const current = getGuestState();
  const prevLesson = current.completedLessons[input.lessonId];
  const isReview = Boolean(prevLesson);

  const xp = calculateLessonXp({
    baseXp: input.baseXp,
    score: input.score,
    isReview,
  });

  const today = getLocalIsoDate();
  const nextStreak = updateStreak(current.streak, today);

  const nowIso = new Date().toISOString();
  const newMistakes: GuestMistake[] = (input.mistakes ?? []).map((m) => ({
    exerciseId: m.exerciseId,
    errorTag: m.errorTag,
    createdAt: nowIso,
  }));

  const mergedSrs = Array.from(
    new Set([...current.srsItemIds, ...(input.srsItemIds ?? [])])
  );

  const nextState: GuestState = {
    ...current,
    completedLessons: {
      ...current.completedLessons,
      [input.lessonId]: {
        bestScore: Math.max(prevLesson?.bestScore ?? 0, input.score),
        attempts: (prevLesson?.attempts ?? 0) + 1,
        completedAt: nowIso,
      },
    },
    totalXp: current.totalXp + xp.totalXp,
    streak: {
      current: nextStreak.current,
      longest: nextStreak.longest,
      lastActiveDate: nextStreak.lastActiveDate,
      freezes: nextStreak.freezes,
    },
    mistakes: [...current.mistakes, ...newMistakes].slice(-200),
    srsItemIds: mergedSrs,
  };

  writeGuestState(nextState);

  return {
    xpEarned: xp.totalXp,
    perfectBonus: xp.perfectBonus,
    streakCurrent: nextStreak.current,
  };
}

function subscribe(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function useGuestState(): GuestState {
  return useSyncExternalStore(
    subscribe,
    getGuestState,
    () => DEFAULT_GUEST_STATE
  );
}
