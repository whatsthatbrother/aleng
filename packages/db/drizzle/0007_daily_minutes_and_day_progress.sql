-- 0007_daily_minutes_and_day_progress.sql
-- Additive migration for 90-day daily plan:
-- 1) profiles.daily_minutes (15 | 30 | 60, default 60)
-- 2) user_daily_progress table with RLS enabled (server-controlled writes via service_role)
-- 3) init_user_onboarding updated with optional p_daily_minutes parameter

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS daily_minutes integer NOT NULL DEFAULT 60;
--> statement-breakpoint

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_daily_minutes_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_daily_minutes_check
      CHECK (daily_minutes IN (15, 30, 60));
  END IF;
END $$;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS public.user_daily_progress (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  level_code public.cefr_code NOT NULL,
  day_number integer NOT NULL CHECK (day_number >= 1 AND day_number <= 120),
  unit_id text NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  lesson_ids text[] NOT NULL DEFAULT '{}'::text[],
  completed_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS user_daily_progress_user_level_day_idx
  ON public.user_daily_progress (user_id, level_code, day_number);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS user_daily_progress_user_level_idx
  ON public.user_daily_progress (user_id, level_code);
--> statement-breakpoint

ALTER TABLE public.user_daily_progress ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

DROP POLICY IF EXISTS "user_daily_progress_owner_select" ON public.user_daily_progress;
CREATE POLICY "user_daily_progress_owner_select"
  ON public.user_daily_progress
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);
--> statement-breakpoint

DROP FUNCTION IF EXISTS public.init_user_onboarding(
  text,
  public.native_dialect,
  public.learning_goal,
  public.accent_pref,
  integer
);
--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.init_user_onboarding(
  p_display_name text,
  p_native_dialect public.native_dialect,
  p_goal public.learning_goal,
  p_accent_pref public.accent_pref,
  p_daily_goal_xp integer,
  p_daily_minutes integer DEFAULT 60
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_name text;
  v_minutes integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_daily_goal_xp IS NULL OR p_daily_goal_xp < 10 OR p_daily_goal_xp > 200 THEN
    RAISE EXCEPTION 'Invalid daily_goal_xp';
  END IF;

  v_minutes := coalesce(p_daily_minutes, 60);
  IF v_minutes NOT IN (15, 30, 60) THEN
    RAISE EXCEPTION 'Invalid daily_minutes';
  END IF;

  v_name := coalesce(nullif(btrim(p_display_name), ''), 'Nxënës');

  INSERT INTO public.profiles (
    user_id, display_name, native_dialect, goal, accent_pref, daily_goal_xp, daily_minutes
  )
  VALUES (
    v_uid, v_name, p_native_dialect, p_goal, p_accent_pref, p_daily_goal_xp, v_minutes
  )
  ON CONFLICT (user_id) DO UPDATE SET
    display_name = EXCLUDED.display_name,
    native_dialect = EXCLUDED.native_dialect,
    goal = EXCLUDED.goal,
    accent_pref = EXCLUDED.accent_pref,
    daily_goal_xp = EXCLUDED.daily_goal_xp,
    daily_minutes = EXCLUDED.daily_minutes;

  INSERT INTO public.streaks (user_id, current, longest, freezes)
  VALUES (v_uid, 0, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_unit_progress (user_id, unit_id, status, crowns)
  VALUES (v_uid, 'a1-u01-hello', 'active', 0)
  ON CONFLICT (user_id, unit_id) DO NOTHING;
END;
$$;
--> statement-breakpoint

REVOKE ALL ON FUNCTION public.init_user_onboarding(
  text,
  public.native_dialect,
  public.learning_goal,
  public.accent_pref,
  integer,
  integer
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.init_user_onboarding(
  text,
  public.native_dialect,
  public.learning_goal,
  public.accent_pref,
  integer,
  integer
) TO authenticated;
