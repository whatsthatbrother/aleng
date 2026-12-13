"use client";

import { useSyncExternalStore } from "react";
import {
  DEFAULT_DAILY_MINUTES,
  State,
  calculateLessonXp,
  newCard,
  normalizeDailyMinutes,
  reviewCard,
  updateStreak,
  type DailyMinutes,
  type Grade,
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

export interface GuestPracticeCompletion {
  kind: "reading" | "dialogue" | "pron" | "writing" | "speaking";
  bestScore: number;
  attempts: number;
  completedAt: string;
}

export interface GuestPlacementResult {
  estimatedCefr: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
  overallScore: number;
  completedAt: string;
}

export interface GuestExamResult {
  testId: string;
  cefr: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
  bestScore: number;
  passed: boolean;
  attempts: number;
  perSkillScores: Record<string, number>;
  completedAt: string;
}

export interface GuestMistake {
  id: string;
  exerciseId: string;
  errorTag: string;
  createdAt: string;
  resolved: boolean;
}

export interface GuestSrsCard {
  id: string;
  itemType: "vocab" | "phrase";
  itemId: string;
  due: string;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: number;
  lastReview: string | null;
}

export interface GuestPrefs {
  displayName: string;
  nativeDialect: NativeDialect;
  goal: LearningGoal;
  dailyGoalXp: number;
  dailyMinutes: DailyMinutes;
  accentPref: AccentPref;
}

export interface GuestState extends GuestPrefs {
  completedLessons: Record<string, GuestLessonCompletion>;
  completedPractice: Record<string, GuestPracticeCompletion>;
  placementResult: GuestPlacementResult | null;
  examResults: Record<string, GuestExamResult>;
  totalXp: number;
  dailyXpLog: Record<string, number>;
  streak: StreakState;
  mistakes: GuestMistake[];
  srsItemIds: string[];
  srsCards: Record<string, GuestSrsCard>;
}

const STORAGE_KEY = "aleng_guest_state_v1";
const CHANGE_EVENT = "aleng:guest-state-changed";

export const DEFAULT_GUEST_STATE: GuestState = {
  displayName: "Mysafir",
  nativeDialect: "tosk",
  goal: "work",
  dailyGoalXp: 20,
  dailyMinutes: DEFAULT_DAILY_MINUTES,
  accentPref: "US",
  completedLessons: {},
  completedPractice: {},
  placementResult: null,
  examResults: {},
  totalXp: 0,
  dailyXpLog: {},
  streak: {
    current: 0,
    longest: 0,
    lastActiveDate: null,
    freezes: 0,
  },
  mistakes: [],
  srsItemIds: [],
  srsCards: {},
};

let cachedRaw: string | null | undefined;
let cachedSnapshot: GuestState = DEFAULT_GUEST_STATE;

function getLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function makeSrsCardKey(
  itemType: "vocab" | "phrase",
  itemId: string
): string {
  return `${itemType}:${itemId}`;
}

function createGuestSrsCard(
  itemType: "vocab" | "phrase",
  itemId: string,
  now: Date = new Date()
): GuestSrsCard {
  const empty = newCard(now);
  return {
    id: makeSrsCardKey(itemType, itemId),
    itemType,
    itemId,
    due: empty.due.toISOString(),
    stability: empty.stability,
    difficulty: empty.difficulty,
    elapsedDays: 0,
    scheduledDays: empty.scheduled_days,
    learningSteps: empty.learning_steps,
    reps: empty.reps,
    lapses: empty.lapses,
    state: empty.state,
    lastReview: null,
  };
}

function normalizeLoadedState(parsed: Partial<GuestState>): GuestState {
  const srsCards: Record<string, GuestSrsCard> = {
    ...(parsed.srsCards ?? {}),
  };

  // Auto-migrate legacy srsItemIds if srsCards wasn't populated yet
  for (const legacyId of parsed.srsItemIds ?? []) {
    const inferredType: "vocab" | "phrase" = legacyId.startsWith("ph-")
      ? "phrase"
      : "vocab";
    const key = makeSrsCardKey(inferredType, legacyId);
    if (!srsCards[key]) {
      srsCards[key] = createGuestSrsCard(inferredType, legacyId);
    }
  }

  const mistakes: GuestMistake[] = (parsed.mistakes ?? []).map((m, idx) => ({
    id: m.id ?? `${m.exerciseId}-${m.createdAt}-${idx}`,
    exerciseId: m.exerciseId,
    errorTag: m.errorTag,
    createdAt: m.createdAt,
    resolved: typeof m.resolved === "boolean" ? m.resolved : false,
  }));

  return {
    ...DEFAULT_GUEST_STATE,
    ...parsed,
    dailyMinutes: normalizeDailyMinutes(parsed.dailyMinutes),
    streak: {
      ...DEFAULT_GUEST_STATE.streak,
      ...(parsed.streak ?? {}),
    },
    completedLessons: parsed.completedLessons ?? {},
    completedPractice: parsed.completedPractice ?? {},
    placementResult: parsed.placementResult ?? null,
    examResults: parsed.examResults ?? {},
    dailyXpLog: parsed.dailyXpLog ?? {},
    mistakes,
    srsItemIds: parsed.srsItemIds ?? [],
    srsCards,
  };
}

/**
 * Pure helper to read today's XP earned by a guest without calling new Date() during render.
 */
export function getTodayGuestXp(state: GuestState, todayIsoDate: string): number {
  return state.dailyXpLog[todayIsoDate] ?? 0;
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
    cachedSnapshot = normalizeLoadedState(parsed);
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
  srsItems?: Array<{ itemType: "vocab" | "phrase"; itemId: string }>;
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

  const now = new Date();
  const nowIso = now.toISOString();
  const newMistakes: GuestMistake[] = (input.mistakes ?? []).map((m, idx) => ({
    id: `${m.exerciseId}-${now.getTime()}-${idx}`,
    exerciseId: m.exerciseId,
    errorTag: m.errorTag,
    createdAt: nowIso,
    resolved: false,
  }));

  const nextSrsCards = { ...current.srsCards };
  const srsList: Array<{ itemType: "vocab" | "phrase"; itemId: string }> =
    input.srsItems ??
    (input.srsItemIds ?? []).map((id) => ({
      itemType: id.startsWith("ph-") ? "phrase" : "vocab",
      itemId: id,
    }));

  for (const item of srsList) {
    const key = makeSrsCardKey(item.itemType, item.itemId);
    if (!nextSrsCards[key]) {
      nextSrsCards[key] = createGuestSrsCard(item.itemType, item.itemId, now);
    }
  }

  const mergedSrsIds = Array.from(
    new Set([...current.srsItemIds, ...srsList.map((s) => s.itemId)])
  );

  const todayKey = getLocalIsoDate(now);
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
    dailyXpLog: {
      ...current.dailyXpLog,
      [todayKey]: (current.dailyXpLog[todayKey] ?? 0) + xp.totalXp,
    },
    streak: {
      current: nextStreak.current,
      longest: nextStreak.longest,
      lastActiveDate: nextStreak.lastActiveDate,
      freezes: nextStreak.freezes,
    },
    mistakes: [...current.mistakes, ...newMistakes].slice(-200),
    srsItemIds: mergedSrsIds,
    srsCards: nextSrsCards,
  };

  writeGuestState(nextState);

  return {
    xpEarned: xp.totalXp,
    perfectBonus: xp.perfectBonus,
    streakCurrent: nextStreak.current,
  };
}

export function reviewGuestSrsCard(
  cardKey: string,
  rating: Grade,
  now: Date = new Date()
): { updatedCard: GuestSrsCard; xpEarned: number; streakCurrent: number } | null {
  const current = getGuestState();
  const existing = current.srsCards[cardKey];
  if (!existing) return null;

  const { card } = reviewCard(
    {
      due: existing.due,
      stability: existing.stability,
      difficulty: existing.difficulty,
      scheduled_days: existing.scheduledDays,
      learning_steps: existing.learningSteps,
      reps: existing.reps,
      lapses: existing.lapses,
      state: existing.state as State,
      last_review: existing.lastReview,
    },
    rating,
    now
  );

  const elapsedDays = existing.lastReview
    ? Math.max(
        0,
        Math.round(
          (now.getTime() - new Date(existing.lastReview).getTime()) / 86_400_000
        )
      )
    : 0;

  const updatedCard: GuestSrsCard = {
    ...existing,
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsedDays,
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    lastReview: now.toISOString(),
  };

  const todayKey = getLocalIsoDate(now);
  const nextStreak = updateStreak(current.streak, todayKey);
  const xpEarned = 2;

  writeGuestState({
    ...current,
    totalXp: current.totalXp + xpEarned,
    dailyXpLog: {
      ...current.dailyXpLog,
      [todayKey]: (current.dailyXpLog[todayKey] ?? 0) + xpEarned,
    },
    streak: {
      current: nextStreak.current,
      longest: nextStreak.longest,
      lastActiveDate: nextStreak.lastActiveDate,
      freezes: nextStreak.freezes,
    },
    srsCards: {
      ...current.srsCards,
      [cardKey]: updatedCard,
    },
  });

  return { updatedCard, xpEarned, streakCurrent: nextStreak.current };
}

export function resolveGuestMistake(
  exerciseId: string,
  now: Date = new Date()
): { xpEarned: number; streakCurrent: number } {
  const current = getGuestState();
  const todayKey = getLocalIsoDate(now);
  const nextStreak = updateStreak(current.streak, todayKey);
  const xpEarned = 3;

  writeGuestState({
    ...current,
    totalXp: current.totalXp + xpEarned,
    dailyXpLog: {
      ...current.dailyXpLog,
      [todayKey]: (current.dailyXpLog[todayKey] ?? 0) + xpEarned,
    },
    streak: {
      current: nextStreak.current,
      longest: nextStreak.longest,
      lastActiveDate: nextStreak.lastActiveDate,
      freezes: nextStreak.freezes,
    },
    mistakes: current.mistakes.map((m) =>
      m.exerciseId === exerciseId ? { ...m, resolved: true } : m
    ),
  });

  return { xpEarned, streakCurrent: nextStreak.current };
}

export function recordGuestPracticeCompletion(input: {
  id: string;
  kind: "reading" | "dialogue" | "pron" | "writing" | "speaking";
  score: number;
  xp: number;
  now?: Date;
}): { xpEarned: number; streakCurrent: number } {
  const now = input.now ?? new Date();
  const current = getGuestState();
  const todayKey = getLocalIsoDate(now);
  const nextStreak = updateStreak(current.streak, todayKey);
  const prev = current.completedPractice[input.id];
  const xpEarned = input.xp;

  writeGuestState({
    ...current,
    completedPractice: {
      ...current.completedPractice,
      [input.id]: {
        kind: input.kind,
        bestScore: Math.max(prev?.bestScore ?? 0, input.score),
        attempts: (prev?.attempts ?? 0) + 1,
        completedAt: now.toISOString(),
      },
    },
    totalXp: current.totalXp + xpEarned,
    dailyXpLog: {
      ...current.dailyXpLog,
      [todayKey]: (current.dailyXpLog[todayKey] ?? 0) + xpEarned,
    },
    streak: {
      current: nextStreak.current,
      longest: nextStreak.longest,
      lastActiveDate: nextStreak.lastActiveDate,
      freezes: nextStreak.freezes,
    },
  });

  return { xpEarned, streakCurrent: nextStreak.current };
}

export function addGuestSrsItem(
  itemType: "vocab" | "phrase",
  itemId: string,
  now: Date = new Date()
): { added: boolean } {
  const current = getGuestState();
  const cardKey = makeSrsCardKey(itemType, itemId);
  if (current.srsCards[cardKey]) {
    return { added: false };
  }

  writeGuestState({
    ...current,
    srsItemIds: Array.from(new Set([...current.srsItemIds, itemId])),
    srsCards: {
      ...current.srsCards,
      [cardKey]: createGuestSrsCard(itemType, itemId, now),
    },
  });

  return { added: true };
}

export function addGuestSrsVocabItem(
  itemId: string,
  now: Date = new Date()
): { added: boolean } {
  return addGuestSrsItem("vocab", itemId, now);
}

export function recordGuestPlacementResult(input: {
  estimatedCefr: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
  overallScore: number;
  xp: number;
  now?: Date;
}): { xpEarned: number; streakCurrent: number } {
  const now = input.now ?? new Date();
  const current = getGuestState();
  const todayKey = getLocalIsoDate(now);
  const nextStreak = updateStreak(current.streak, todayKey);
  const xpEarned = input.xp;

  writeGuestState({
    ...current,
    placementResult: {
      estimatedCefr: input.estimatedCefr,
      overallScore: input.overallScore,
      completedAt: now.toISOString(),
    },
    totalXp: current.totalXp + xpEarned,
    dailyXpLog: {
      ...current.dailyXpLog,
      [todayKey]: (current.dailyXpLog[todayKey] ?? 0) + xpEarned,
    },
    streak: {
      current: nextStreak.current,
      longest: nextStreak.longest,
      lastActiveDate: nextStreak.lastActiveDate,
      freezes: nextStreak.freezes,
    },
  });

  return { xpEarned, streakCurrent: nextStreak.current };
}

export function recordGuestExamResult(input: {
  testId: string;
  cefr: GuestExamResult["cefr"];
  overallScore: number;
  passed: boolean;
  perSkillScores: Record<string, number>;
  xp: number;
  now?: Date;
}): { xpEarned: number; streakCurrent: number } {
  const now = input.now ?? new Date();
  const current = getGuestState();
  const todayKey = getLocalIsoDate(now);
  const nextStreak = updateStreak(current.streak, todayKey);
  const prev = current.examResults[input.cefr];
  const xpEarned = input.passed
    ? input.xp
    : Math.max(15, Math.round(input.xp * 0.25));

  writeGuestState({
    ...current,
    examResults: {
      ...current.examResults,
      [input.cefr]: {
        testId: input.testId,
        cefr: input.cefr,
        bestScore: Math.max(prev?.bestScore ?? 0, input.overallScore),
        passed: Boolean(prev?.passed || input.passed),
        attempts: (prev?.attempts ?? 0) + 1,
        perSkillScores: input.perSkillScores,
        completedAt: now.toISOString(),
      },
    },
    totalXp: current.totalXp + xpEarned,
    dailyXpLog: {
      ...current.dailyXpLog,
      [todayKey]: (current.dailyXpLog[todayKey] ?? 0) + xpEarned,
    },
    streak: {
      current: nextStreak.current,
      longest: nextStreak.longest,
      lastActiveDate: nextStreak.lastActiveDate,
      freezes: nextStreak.freezes,
    },
  });

  return { xpEarned, streakCurrent: nextStreak.current };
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
