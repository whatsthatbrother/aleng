export interface AchievementDef {
  id: string;
  slug: string;
  titleSq: string;
  descriptionSq: string;
  icon: string;
}

export const ACHIEVEMENT_DEFS: AchievementDef[] = [
  {
    id: "ach-first-lesson",
    slug: "first_lesson",
    titleSq: "Hapi i parë",
    descriptionSq: "Përfundo mësimin tënd të parë.",
    icon: "award",
  },
  {
    id: "ach-xp-100",
    slug: "xp_100",
    titleSq: "100 XP",
    descriptionSq: "Grumbullo të paktën 100 XP gjithsej.",
    icon: "sparkles",
  },
  {
    id: "ach-streak-3",
    slug: "streak_3",
    titleSq: "3 ditë radhazi",
    descriptionSq: "Mbaj një streak prej të paktën 3 ditësh.",
    icon: "flame",
  },
  {
    id: "ach-unit-master",
    slug: "unit_master",
    titleSq: "Mjeshtër i njësisë",
    descriptionSq: "Kalo Checkpoint-in e një njësie me të paktën 80%.",
    icon: "trophy",
  },
  {
    id: "ach-bookworm",
    slug: "bookworm",
    titleSq: "Lexues i zellshëm",
    descriptionSq: "Përfundo të paktën 1 tregim në seksionin Lexim.",
    icon: "book",
  },
  {
    id: "ach-good-listener",
    slug: "good_listener",
    titleSq: "Vesh i mprehtë",
    descriptionSq: "Përfundo të paktën 1 dialog në seksionin Dëgjim.",
    icon: "headphones",
  },
  {
    id: "ach-pron-pro",
    slug: "pron_pro",
    titleSq: "Shqiptim i pastër",
    descriptionSq: "Përfundo të paktën 1 stërvitje në Laboratorin e Shqiptimit.",
    icon: "mic",
  },
  {
    id: "ach-writer-star",
    slug: "writer_star",
    titleSq: "Shkrues & Folës aktiv",
    descriptionSq: "Përfundo të paktën 1 ushtrim Shkrimi ose Bisede Roleplay.",
    icon: "pen",
  },
];

export interface AchievementMetrics {
  totalXp: number;
  streakLongest: number;
  completedLessonsCount: number;
  passedUnitsCount: number;
  readingsDone: number;
  dialoguesDone: number;
  pronDone: number;
  writingOrSpeakingDone: number;
}

export function evaluateAchievements(metrics: AchievementMetrics): string[] {
  const unlocked: string[] = [];
  if (metrics.completedLessonsCount >= 1) unlocked.push("first_lesson");
  if (metrics.totalXp >= 100) unlocked.push("xp_100");
  if (metrics.streakLongest >= 3) unlocked.push("streak_3");
  if (metrics.passedUnitsCount >= 1) unlocked.push("unit_master");
  if (metrics.readingsDone >= 1) unlocked.push("bookworm");
  if (metrics.dialoguesDone >= 1) unlocked.push("good_listener");
  if (metrics.pronDone >= 1) unlocked.push("pron_pro");
  if (metrics.writingOrSpeakingDone >= 1) unlocked.push("writer_star");
  return unlocked;
}
