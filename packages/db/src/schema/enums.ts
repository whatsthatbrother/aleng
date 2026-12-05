import { pgEnum } from "drizzle-orm/pg-core";

export const cefrCodeEnum = pgEnum("cefr_code", [
  "A1",
  "A2",
  "B1",
  "B2",
  "C1",
  "C2",
]);

export const lessonTypePgEnum = pgEnum("lesson_type", [
  "vocab",
  "grammar",
  "phrases",
  "listening",
  "pron",
  "speaking",
  "reading",
  "writing",
  "review",
  "checkpoint",
]);

export const phraseRegisterEnum = pgEnum("phrase_register", [
  "formal",
  "neutral",
  "informal",
  "slang",
]);

export const mediaKindEnum = pgEnum("media_kind", ["audio", "image"]);

export const dialectEnum = pgEnum("native_dialect", ["geg", "tosk"]);

export const learningGoalEnum = pgEnum("learning_goal", [
  "work",
  "travel",
  "study",
  "diaspora",
]);

export const accentPrefEnum = pgEnum("accent_pref", ["US", "UK"]);

export const unitProgressStatusEnum = pgEnum("unit_progress_status", [
  "locked",
  "active",
  "done",
  "mastered",
]);

export const lessonProgressStatusEnum = pgEnum("lesson_progress_status", [
  "locked",
  "active",
  "completed",
]);

export const srsItemTypeEnum = pgEnum("srs_item_type", [
  "vocab",
  "phrase",
  "grammar",
  "error",
]);

export const skillPgEnum = pgEnum("skill_type", [
  "listening",
  "speaking",
  "reading",
  "writing",
  "vocab",
  "grammar",
]);

export const testKindEnum = pgEnum("test_kind", [
  "placement",
  "unit",
  "level_exam",
]);
