import {
  integer,
  jsonb,
  pgTable,
  text,
} from "drizzle-orm/pg-core";
import {
  cefrCodeEnum,
  lessonTypePgEnum,
  mediaKindEnum,
  phraseRegisterEnum,
} from "./enums";

export const mediaAssets = pgTable("media_assets", {
  id: text("id").primaryKey(),
  kind: mediaKindEnum("kind").notNull(),
  url: text("url").notNull(),
  voice: text("voice"),
  durationMs: integer("duration_ms"),
  hash: text("hash").notNull(),
});

export const levels = pgTable("levels", {
  id: text("id").primaryKey(),
  code: cefrCodeEnum("code").notNull().unique(),
  order: integer("order").notNull(),
  titleSq: text("title_sq").notNull(),
  canDoSq: jsonb("can_do_sq").$type<string[]>().notNull(),
});

export const units = pgTable("units", {
  id: text("id").primaryKey(),
  levelId: text("level_id")
    .notNull()
    .references(() => levels.id, { onDelete: "cascade" }),
  order: integer("order").notNull(),
  slug: text("slug").notNull().unique(),
  theme: text("theme").notNull(),
  titleSq: text("title_sq").notNull(),
  canDo: jsonb("can_do").$type<string[]>().notNull(),
  unlockRule: jsonb("unlock_rule")
    .$type<{ minCheckpointScore: number }>()
    .notNull(),
});

export const lessons = pgTable("lessons", {
  id: text("id").primaryKey(),
  unitId: text("unit_id")
    .notNull()
    .references(() => units.id, { onDelete: "cascade" }),
  order: integer("order").notNull(),
  type: lessonTypePgEnum("type").notNull(),
  estMinutes: integer("est_minutes").notNull(),
  xp: integer("xp").notNull(),
});

export const exercises = pgTable("exercises", {
  id: text("id").primaryKey(),
  lessonId: text("lesson_id")
    .notNull()
    .references(() => lessons.id, { onDelete: "cascade" }),
  order: integer("order").notNull(),
  kind: text("kind").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  answer: jsonb("answer").$type<Record<string, unknown>>().notNull(),
  errorTags: jsonb("error_tags").$type<string[]>().notNull(),
  audioId: text("audio_id").references(() => mediaAssets.id),
});

export const vocabItems = pgTable("vocab_items", {
  id: text("id").primaryKey(),
  lemma: text("lemma").notNull(),
  pos: text("pos").notNull(),
  ipaUs: text("ipa_us").notNull(),
  ipaUk: text("ipa_uk").notNull(),
  cefr: cefrCodeEnum("cefr").notNull(),
  freqRank: integer("freq_rank"),
  imageId: text("image_id").references(() => mediaAssets.id),
});

export const vocabSenses = pgTable("vocab_senses", {
  id: text("id").primaryKey(),
  vocabId: text("vocab_id")
    .notNull()
    .references(() => vocabItems.id, { onDelete: "cascade" }),
  meaningSq: text("meaning_sq").notNull(),
  exampleEn: text("example_en").notNull(),
  exampleSq: text("example_sq").notNull(),
  audioUsId: text("audio_us_id").references(() => mediaAssets.id),
  audioUkId: text("audio_uk_id").references(() => mediaAssets.id),
  collocations: jsonb("collocations").$type<string[]>().notNull(),
});

export const phrases = pgTable("phrases", {
  id: text("id").primaryKey(),
  textEn: text("text_en").notNull(),
  meaningSq: text("meaning_sq").notNull(),
  register: phraseRegisterEnum("register").notNull(),
  context: text("context").notNull(),
  cefr: cefrCodeEnum("cefr").notNull(),
  audioId: text("audio_id").references(() => mediaAssets.id),
});

export const grammarTopics = pgTable("grammar_topics", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  cefr: cefrCodeEnum("cefr").notNull(),
  explanationMdxSq: text("explanation_mdx_sq").notNull(),
  albanianContrastMdx: text("albanian_contrast_mdx").notNull(),
  commonErrors: jsonb("common_errors")
    .$type<Array<{ wrong: string; right: string; noteSq: string; errorTag: string }>>()
    .notNull(),
});

export const falseFriends = pgTable("false_friends", {
  id: text("id").primaryKey(),
  en: text("en").notNull(),
  sqLooksLike: text("sq_looks_like").notNull(),
  realMeaningSq: text("real_meaning_sq").notNull(),
  example: text("example").notNull(),
});

export const dialogues = pgTable("dialogues", {
  id: text("id").primaryKey(),
  cefr: cefrCodeEnum("cefr").notNull(),
  title: text("title").notNull(),
  speakers: jsonb("speakers").$type<Array<{ id: string; name: string; voice: string }>>().notNull(),
  transcript: jsonb("transcript").$type<Array<Record<string, unknown>>>().notNull(),
  audioId: text("audio_id").references(() => mediaAssets.id),
  quiz: jsonb("quiz").$type<Array<Record<string, unknown>>>().notNull(),
});

export const readings = pgTable("readings", {
  id: text("id").primaryKey(),
  cefr: cefrCodeEnum("cefr").notNull(),
  genre: text("genre").notNull(),
  title: text("title").notNull(),
  body: jsonb("body").$type<Array<Record<string, unknown>>>().notNull(),
  glossary: jsonb("glossary").$type<Record<string, string>>().notNull(),
  quiz: jsonb("quiz").$type<Array<Record<string, unknown>>>().notNull(),
});

export const writingPrompts = pgTable("writing_prompts", {
  id: text("id").primaryKey(),
  cefr: cefrCodeEnum("cefr").notNull(),
  genre: text("genre").notNull(),
  instructionsSq: text("instructions_sq").notNull(),
  rubric: jsonb("rubric").$type<Record<string, unknown>>().notNull(),
});

export const speakingScenarios = pgTable("speaking_scenarios", {
  id: text("id").primaryKey(),
  cefr: cefrCodeEnum("cefr").notNull(),
  setting: text("setting").notNull(),
  aiPersona: text("ai_persona").notNull(),
  goals: jsonb("goals").$type<string[]>().notNull(),
  targetPhrases: jsonb("target_phrases").$type<string[]>().notNull(),
});

export const pronDrills = pgTable("pron_drills", {
  id: text("id").primaryKey(),
  phoneme: text("phoneme").notNull(),
  minimalPairs: jsonb("minimal_pairs")
    .$type<Array<{ wordA: string; wordB: string; ipaA: string; ipaB: string }>>()
    .notNull(),
  words: jsonb("words").$type<string[]>().notNull(),
  sentences: jsonb("sentences").$type<string[]>().notNull(),
});
