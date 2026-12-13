import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  accentPrefEnum,
  cefrCodeEnum,
  dialectEnum,
  learningGoalEnum,
  lessonProgressStatusEnum,
  skillPgEnum,
  srsItemTypeEnum,
  testKindEnum,
  unitProgressStatusEnum,
} from "./enums";
import {
  lessons,
  pronDrills,
  speakingScenarios,
  units,
  writingPrompts,
} from "./curriculum";

export const profiles = pgTable("profiles", {
  userId: uuid("user_id").primaryKey(),
  displayName: text("display_name").notNull(),
  nativeDialect: dialectEnum("native_dialect").default("tosk").notNull(),
  goal: learningGoalEnum("goal").default("work").notNull(),
  dailyGoalXp: integer("daily_goal_xp").default(20).notNull(),
  dailyMinutes: integer("daily_minutes").default(60).notNull(),
  accentPref: accentPrefEnum("accent_pref").default("US").notNull(),
  currentLevel: cefrCodeEnum("current_level").default("A1").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const userDailyProgress = pgTable(
  "user_daily_progress",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    levelCode: cefrCodeEnum("level_code").notNull(),
    dayNumber: integer("day_number").notNull(),
    unitId: text("unit_id")
      .notNull()
      .references(() => units.id, { onDelete: "cascade" }),
    lessonIds: text("lesson_ids").array().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("user_daily_progress_user_level_day_idx").on(
      t.userId,
      t.levelCode,
      t.dayNumber
    ),
    index("user_daily_progress_user_level_idx").on(t.userId, t.levelCode),
  ]
);

export const userLessonProgress = pgTable(
  "user_lesson_progress",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    lessonId: text("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    status: lessonProgressStatusEnum("status").default("active").notNull(),
    bestScore: doublePrecision("best_score").default(0).notNull(),
    attempts: integer("attempts").default(0).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("user_lesson_unique_idx").on(t.userId, t.lessonId),
  ]
);

export const userUnitProgress = pgTable(
  "user_unit_progress",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    unitId: text("unit_id")
      .notNull()
      .references(() => units.id, { onDelete: "cascade" }),
    status: unitProgressStatusEnum("status").default("locked").notNull(),
    crowns: integer("crowns").default(0).notNull(),
  },
  (t) => [uniqueIndex("user_unit_unique_idx").on(t.userId, t.unitId)]
);

export const srsCards = pgTable(
  "srs_cards",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    itemType: srsItemTypeEnum("item_type").notNull(),
    itemId: text("item_id").notNull(),
    due: timestamp("due", { withTimezone: true }).defaultNow().notNull(),
    stability: doublePrecision("stability").default(0).notNull(),
    difficulty: doublePrecision("difficulty").default(0).notNull(),
    elapsedDays: integer("elapsed_days").default(0).notNull(),
    scheduledDays: integer("scheduled_days").default(0).notNull(),
    learningSteps: integer("learning_steps").default(0).notNull(),
    reps: integer("reps").default(0).notNull(),
    lapses: integer("lapses").default(0).notNull(),
    state: smallint("state").default(0).notNull(),
    lastReview: timestamp("last_review", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("srs_user_item_unique_idx").on(t.userId, t.itemType, t.itemId),
    index("srs_user_due_idx").on(t.userId, t.due),
  ]
);

export const srsReviewLogs = pgTable("srs_review_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  cardId: uuid("card_id")
    .notNull()
    .references(() => srsCards.id, { onDelete: "cascade" }),
  rating: smallint("rating").notNull(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }).defaultNow().notNull(),
  elapsedDays: integer("elapsed_days").notNull(),
  scheduledDays: integer("scheduled_days").notNull(),
});

export const mistakes = pgTable(
  "mistakes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    exerciseId: text("exercise_id").notNull(),
    errorTag: text("error_tag").notNull(),
    userAnswer: jsonb("user_answer").$type<unknown>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    resolved: boolean("resolved").default(false).notNull(),
  },
  (t) => [index("mistakes_user_resolved_idx").on(t.userId, t.resolved)]
);

export const skillScores = pgTable(
  "skill_scores",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    skill: skillPgEnum("skill").notNull(),
    cefrEstimate: cefrCodeEnum("cefr_estimate").default("A1").notNull(),
    score: doublePrecision("score").default(0).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("skill_scores_user_skill_idx").on(t.userId, t.skill)]
);

export const xpEvents = pgTable(
  "xp_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    source: text("source").notNull(),
    amount: integer("amount").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("xp_events_user_created_idx").on(t.userId, t.createdAt)]
);

export const streaks = pgTable("streaks", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => profiles.userId, { onDelete: "cascade" }),
  current: integer("current").default(0).notNull(),
  longest: integer("longest").default(0).notNull(),
  lastActiveDate: date("last_active_date"),
  freezes: integer("freezes").default(0).notNull(),
});

export const achievements = pgTable("achievements", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  titleSq: text("title_sq").notNull(),
  descriptionSq: text("description_sq").notNull(),
  icon: text("icon").notNull(),
});

export const userAchievements = pgTable(
  "user_achievements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    achievementId: text("achievement_id")
      .notNull()
      .references(() => achievements.id, { onDelete: "cascade" }),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("user_achievement_unique_idx").on(t.userId, t.achievementId)]
);

export const dailyQuests = pgTable("daily_quests", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  titleSq: text("title_sq").notNull(),
  target: integer("target").notNull(),
  xpReward: integer("xp_reward").notNull(),
});

export const userQuests = pgTable(
  "user_quests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    questId: text("quest_id")
      .notNull()
      .references(() => dailyQuests.id, { onDelete: "cascade" }),
    questDate: date("quest_date").notNull(),
    progress: integer("progress").default(0).notNull(),
    completed: boolean("completed").default(false).notNull(),
  },
  (t) => [uniqueIndex("user_quest_date_idx").on(t.userId, t.questId, t.questDate)]
);

export const leagues = pgTable("leagues", {
  id: text("id").primaryKey(),
  tier: integer("tier").notNull().unique(),
  nameSq: text("name_sq").notNull(),
});

export const leagueMemberships = pgTable(
  "league_memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    leagueId: text("league_id")
      .notNull()
      .references(() => leagues.id, { onDelete: "cascade" }),
    week: text("week").notNull(),
    xp: integer("xp").default(0).notNull(),
  },
  (t) => [uniqueIndex("league_user_week_idx").on(t.userId, t.week)]
);

export const tests = pgTable("tests", {
  id: text("id").primaryKey(),
  kind: testKindEnum("kind").notNull(),
  cefr: cefrCodeEnum("cefr").notNull(),
  config: jsonb("config").$type<Record<string, unknown>>().notNull(),
});

export const testAttempts = pgTable("test_attempts", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => profiles.userId, { onDelete: "cascade" }),
  testId: text("test_id")
    .notNull()
    .references(() => tests.id, { onDelete: "cascade" }),
  perSkillScores: jsonb("per_skill_scores")
    .$type<Record<string, number>>()
    .notNull(),
  passed: boolean("passed").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const pronAttempts = pgTable("pron_attempts", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => profiles.userId, { onDelete: "cascade" }),
  drillId: text("drill_id")
    .notNull()
    .references(() => pronDrills.id, { onDelete: "cascade" }),
  overall: doublePrecision("overall").notNull(),
  phonemeScores: jsonb("phoneme_scores")
    .$type<Array<{ phoneme: string; score: number }>>()
    .notNull(),
  audioUrl: text("audio_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const writingSubmissions = pgTable("writing_submissions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => profiles.userId, { onDelete: "cascade" }),
  promptId: text("prompt_id")
    .notNull()
    .references(() => writingPrompts.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  aiFeedback: jsonb("ai_feedback").$type<Record<string, unknown>>().notNull(),
  score: doublePrecision("score").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const speakingSessions = pgTable("speaking_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => profiles.userId, { onDelete: "cascade" }),
  scenarioId: text("scenario_id")
    .notNull()
    .references(() => speakingScenarios.id, { onDelete: "cascade" }),
  transcript: jsonb("transcript").$type<Array<Record<string, unknown>>>().notNull(),
  feedback: jsonb("feedback").$type<Record<string, unknown>>().notNull(),
  durationS: integer("duration_s").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const aiUsage = pgTable(
  "ai_usage",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    usageDate: date("usage_date").defaultNow().notNull(),
    requestCount: integer("request_count").default(0).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.usageDate] })]
);

export const certificates = pgTable(
  "certificates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    testId: text("test_id")
      .notNull()
      .references(() => tests.id, { onDelete: "cascade" }),
    cefr: cefrCodeEnum("cefr").notNull(),
    overallScore: doublePrecision("overall_score").notNull(),
    perSkillScores: jsonb("per_skill_scores")
      .$type<Record<string, number>>()
      .notNull(),
    holderName: text("holder_name").notNull(),
    issuedAt: timestamp("issued_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("certificates_user_test_unique").on(t.userId, t.testId)]
);
