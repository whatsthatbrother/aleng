CREATE TYPE "public"."accent_pref" AS ENUM('US', 'UK');--> statement-breakpoint
CREATE TYPE "public"."cefr_code" AS ENUM('A1', 'A2', 'B1', 'B2', 'C1', 'C2');--> statement-breakpoint
CREATE TYPE "public"."native_dialect" AS ENUM('geg', 'tosk');--> statement-breakpoint
CREATE TYPE "public"."learning_goal" AS ENUM('work', 'travel', 'study', 'diaspora');--> statement-breakpoint
CREATE TYPE "public"."lesson_progress_status" AS ENUM('locked', 'active', 'completed');--> statement-breakpoint
CREATE TYPE "public"."lesson_type" AS ENUM('vocab', 'grammar', 'phrases', 'listening', 'pron', 'speaking', 'reading', 'writing', 'review', 'checkpoint');--> statement-breakpoint
CREATE TYPE "public"."media_kind" AS ENUM('audio', 'image');--> statement-breakpoint
CREATE TYPE "public"."phrase_register" AS ENUM('formal', 'neutral', 'informal', 'slang');--> statement-breakpoint
CREATE TYPE "public"."skill_type" AS ENUM('listening', 'speaking', 'reading', 'writing', 'vocab', 'grammar');--> statement-breakpoint
CREATE TYPE "public"."srs_item_type" AS ENUM('vocab', 'phrase', 'grammar', 'error');--> statement-breakpoint
CREATE TYPE "public"."test_kind" AS ENUM('placement', 'unit', 'level_exam');--> statement-breakpoint
CREATE TYPE "public"."unit_progress_status" AS ENUM('locked', 'active', 'done', 'mastered');--> statement-breakpoint
CREATE TABLE "dialogues" (
	"id" text PRIMARY KEY NOT NULL,
	"cefr" "cefr_code" NOT NULL,
	"title" text NOT NULL,
	"speakers" jsonb NOT NULL,
	"transcript" jsonb NOT NULL,
	"audio_id" text,
	"quiz" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exercises" (
	"id" text PRIMARY KEY NOT NULL,
	"lesson_id" text NOT NULL,
	"order" integer NOT NULL,
	"kind" text NOT NULL,
	"payload" jsonb NOT NULL,
	"answer" jsonb NOT NULL,
	"error_tags" jsonb NOT NULL,
	"audio_id" text
);
--> statement-breakpoint
CREATE TABLE "false_friends" (
	"id" text PRIMARY KEY NOT NULL,
	"en" text NOT NULL,
	"sq_looks_like" text NOT NULL,
	"real_meaning_sq" text NOT NULL,
	"example" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "grammar_topics" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"cefr" "cefr_code" NOT NULL,
	"explanation_mdx_sq" text NOT NULL,
	"albanian_contrast_mdx" text NOT NULL,
	"common_errors" jsonb NOT NULL,
	CONSTRAINT "grammar_topics_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "lessons" (
	"id" text PRIMARY KEY NOT NULL,
	"unit_id" text NOT NULL,
	"order" integer NOT NULL,
	"type" "lesson_type" NOT NULL,
	"est_minutes" integer NOT NULL,
	"xp" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "levels" (
	"id" text PRIMARY KEY NOT NULL,
	"code" "cefr_code" NOT NULL,
	"order" integer NOT NULL,
	"title_sq" text NOT NULL,
	"can_do_sq" jsonb NOT NULL,
	CONSTRAINT "levels_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "media_assets" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" "media_kind" NOT NULL,
	"url" text NOT NULL,
	"voice" text,
	"duration_ms" integer,
	"hash" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "phrases" (
	"id" text PRIMARY KEY NOT NULL,
	"text_en" text NOT NULL,
	"meaning_sq" text NOT NULL,
	"register" "phrase_register" NOT NULL,
	"context" text NOT NULL,
	"cefr" "cefr_code" NOT NULL,
	"audio_id" text
);
--> statement-breakpoint
CREATE TABLE "pron_drills" (
	"id" text PRIMARY KEY NOT NULL,
	"phoneme" text NOT NULL,
	"minimal_pairs" jsonb NOT NULL,
	"words" jsonb NOT NULL,
	"sentences" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "readings" (
	"id" text PRIMARY KEY NOT NULL,
	"cefr" "cefr_code" NOT NULL,
	"genre" text NOT NULL,
	"title" text NOT NULL,
	"body" jsonb NOT NULL,
	"glossary" jsonb NOT NULL,
	"quiz" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "speaking_scenarios" (
	"id" text PRIMARY KEY NOT NULL,
	"cefr" "cefr_code" NOT NULL,
	"setting" text NOT NULL,
	"ai_persona" text NOT NULL,
	"goals" jsonb NOT NULL,
	"target_phrases" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "units" (
	"id" text PRIMARY KEY NOT NULL,
	"level_id" text NOT NULL,
	"order" integer NOT NULL,
	"slug" text NOT NULL,
	"theme" text NOT NULL,
	"title_sq" text NOT NULL,
	"can_do" jsonb NOT NULL,
	"unlock_rule" jsonb NOT NULL,
	CONSTRAINT "units_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "vocab_items" (
	"id" text PRIMARY KEY NOT NULL,
	"lemma" text NOT NULL,
	"pos" text NOT NULL,
	"ipa_us" text NOT NULL,
	"ipa_uk" text NOT NULL,
	"cefr" "cefr_code" NOT NULL,
	"freq_rank" integer,
	"image_id" text
);
--> statement-breakpoint
CREATE TABLE "vocab_senses" (
	"id" text PRIMARY KEY NOT NULL,
	"vocab_id" text NOT NULL,
	"meaning_sq" text NOT NULL,
	"example_en" text NOT NULL,
	"example_sq" text NOT NULL,
	"audio_us_id" text,
	"audio_uk_id" text,
	"collocations" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "writing_prompts" (
	"id" text PRIMARY KEY NOT NULL,
	"cefr" "cefr_code" NOT NULL,
	"genre" text NOT NULL,
	"instructions_sq" text NOT NULL,
	"rubric" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "achievements" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title_sq" text NOT NULL,
	"description_sq" text NOT NULL,
	"icon" text NOT NULL,
	CONSTRAINT "achievements_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "daily_quests" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"title_sq" text NOT NULL,
	"target" integer NOT NULL,
	"xp_reward" integer NOT NULL,
	CONSTRAINT "daily_quests_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "league_memberships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"league_id" text NOT NULL,
	"week" text NOT NULL,
	"xp" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "leagues" (
	"id" text PRIMARY KEY NOT NULL,
	"tier" integer NOT NULL,
	"name_sq" text NOT NULL,
	CONSTRAINT "leagues_tier_unique" UNIQUE("tier")
);
--> statement-breakpoint
CREATE TABLE "mistakes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"exercise_id" text NOT NULL,
	"error_tag" text NOT NULL,
	"user_answer" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"display_name" text NOT NULL,
	"native_dialect" "native_dialect" DEFAULT 'tosk' NOT NULL,
	"goal" "learning_goal" DEFAULT 'work' NOT NULL,
	"daily_goal_xp" integer DEFAULT 20 NOT NULL,
	"accent_pref" "accent_pref" DEFAULT 'US' NOT NULL,
	"current_level" "cefr_code" DEFAULT 'A1' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pron_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"drill_id" text NOT NULL,
	"overall" double precision NOT NULL,
	"phoneme_scores" jsonb NOT NULL,
	"audio_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "skill_scores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"skill" "skill_type" NOT NULL,
	"cefr_estimate" "cefr_code" DEFAULT 'A1' NOT NULL,
	"score" double precision DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "speaking_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"scenario_id" text NOT NULL,
	"transcript" jsonb NOT NULL,
	"feedback" jsonb NOT NULL,
	"duration_s" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "srs_cards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"item_type" "srs_item_type" NOT NULL,
	"item_id" text NOT NULL,
	"due" timestamp with time zone DEFAULT now() NOT NULL,
	"stability" double precision DEFAULT 0 NOT NULL,
	"difficulty" double precision DEFAULT 0 NOT NULL,
	"elapsed_days" integer DEFAULT 0 NOT NULL,
	"scheduled_days" integer DEFAULT 0 NOT NULL,
	"reps" integer DEFAULT 0 NOT NULL,
	"lapses" integer DEFAULT 0 NOT NULL,
	"state" smallint DEFAULT 0 NOT NULL,
	"last_review" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "srs_review_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"card_id" uuid NOT NULL,
	"rating" smallint NOT NULL,
	"reviewed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"elapsed_days" integer NOT NULL,
	"scheduled_days" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "streaks" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"current" integer DEFAULT 0 NOT NULL,
	"longest" integer DEFAULT 0 NOT NULL,
	"last_active_date" date,
	"freezes" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "test_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"test_id" text NOT NULL,
	"per_skill_scores" jsonb NOT NULL,
	"passed" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tests" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" "test_kind" NOT NULL,
	"cefr" "cefr_code" NOT NULL,
	"config" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_achievements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"achievement_id" text NOT NULL,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_lesson_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"lesson_id" text NOT NULL,
	"status" "lesson_progress_status" DEFAULT 'active' NOT NULL,
	"best_score" double precision DEFAULT 0 NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "user_quests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"quest_id" text NOT NULL,
	"quest_date" date NOT NULL,
	"progress" integer DEFAULT 0 NOT NULL,
	"completed" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_unit_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"unit_id" text NOT NULL,
	"status" "unit_progress_status" DEFAULT 'locked' NOT NULL,
	"crowns" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "writing_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"prompt_id" text NOT NULL,
	"text" text NOT NULL,
	"ai_feedback" jsonb NOT NULL,
	"score" double precision NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "xp_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"source" text NOT NULL,
	"amount" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dialogues" ADD CONSTRAINT "dialogues_audio_id_media_assets_id_fk" FOREIGN KEY ("audio_id") REFERENCES "public"."media_assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_audio_id_media_assets_id_fk" FOREIGN KEY ("audio_id") REFERENCES "public"."media_assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "phrases" ADD CONSTRAINT "phrases_audio_id_media_assets_id_fk" FOREIGN KEY ("audio_id") REFERENCES "public"."media_assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "units" ADD CONSTRAINT "units_level_id_levels_id_fk" FOREIGN KEY ("level_id") REFERENCES "public"."levels"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vocab_items" ADD CONSTRAINT "vocab_items_image_id_media_assets_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media_assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vocab_senses" ADD CONSTRAINT "vocab_senses_vocab_id_vocab_items_id_fk" FOREIGN KEY ("vocab_id") REFERENCES "public"."vocab_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vocab_senses" ADD CONSTRAINT "vocab_senses_audio_us_id_media_assets_id_fk" FOREIGN KEY ("audio_us_id") REFERENCES "public"."media_assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vocab_senses" ADD CONSTRAINT "vocab_senses_audio_uk_id_media_assets_id_fk" FOREIGN KEY ("audio_uk_id") REFERENCES "public"."media_assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "league_memberships" ADD CONSTRAINT "league_memberships_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "league_memberships" ADD CONSTRAINT "league_memberships_league_id_leagues_id_fk" FOREIGN KEY ("league_id") REFERENCES "public"."leagues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mistakes" ADD CONSTRAINT "mistakes_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pron_attempts" ADD CONSTRAINT "pron_attempts_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pron_attempts" ADD CONSTRAINT "pron_attempts_drill_id_pron_drills_id_fk" FOREIGN KEY ("drill_id") REFERENCES "public"."pron_drills"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skill_scores" ADD CONSTRAINT "skill_scores_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "speaking_sessions" ADD CONSTRAINT "speaking_sessions_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "speaking_sessions" ADD CONSTRAINT "speaking_sessions_scenario_id_speaking_scenarios_id_fk" FOREIGN KEY ("scenario_id") REFERENCES "public"."speaking_scenarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "srs_cards" ADD CONSTRAINT "srs_cards_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "srs_review_logs" ADD CONSTRAINT "srs_review_logs_card_id_srs_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."srs_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "streaks" ADD CONSTRAINT "streaks_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_test_id_tests_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."tests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_achievements" ADD CONSTRAINT "user_achievements_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_achievements" ADD CONSTRAINT "user_achievements_achievement_id_achievements_id_fk" FOREIGN KEY ("achievement_id") REFERENCES "public"."achievements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_lesson_progress" ADD CONSTRAINT "user_lesson_progress_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_lesson_progress" ADD CONSTRAINT "user_lesson_progress_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_quests" ADD CONSTRAINT "user_quests_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_quests" ADD CONSTRAINT "user_quests_quest_id_daily_quests_id_fk" FOREIGN KEY ("quest_id") REFERENCES "public"."daily_quests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_unit_progress" ADD CONSTRAINT "user_unit_progress_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_unit_progress" ADD CONSTRAINT "user_unit_progress_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "writing_submissions" ADD CONSTRAINT "writing_submissions_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "writing_submissions" ADD CONSTRAINT "writing_submissions_prompt_id_writing_prompts_id_fk" FOREIGN KEY ("prompt_id") REFERENCES "public"."writing_prompts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "xp_events" ADD CONSTRAINT "xp_events_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "league_user_week_idx" ON "league_memberships" USING btree ("user_id","week");--> statement-breakpoint
CREATE INDEX "mistakes_user_resolved_idx" ON "mistakes" USING btree ("user_id","resolved");--> statement-breakpoint
CREATE UNIQUE INDEX "skill_scores_user_skill_idx" ON "skill_scores" USING btree ("user_id","skill");--> statement-breakpoint
CREATE UNIQUE INDEX "srs_user_item_unique_idx" ON "srs_cards" USING btree ("user_id","item_type","item_id");--> statement-breakpoint
CREATE INDEX "srs_user_due_idx" ON "srs_cards" USING btree ("user_id","due");--> statement-breakpoint
CREATE UNIQUE INDEX "user_achievement_unique_idx" ON "user_achievements" USING btree ("user_id","achievement_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_lesson_unique_idx" ON "user_lesson_progress" USING btree ("user_id","lesson_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_quest_date_idx" ON "user_quests" USING btree ("user_id","quest_id","quest_date");--> statement-breakpoint
CREATE UNIQUE INDEX "user_unit_unique_idx" ON "user_unit_progress" USING btree ("user_id","unit_id");--> statement-breakpoint
CREATE INDEX "xp_events_user_created_idx" ON "xp_events" USING btree ("user_id","created_at");