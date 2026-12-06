-- ============================================================================
-- AlEng 0003: K1 Fix — Lock Down Privileged RPCs to service_role ONLY
-- Drops authenticated-callable versions (and removes migrate_guest_progress),
-- replacing them with p_user_id-scoped RPCs executable ONLY by service_role.
-- ============================================================================

DROP FUNCTION IF EXISTS public.migrate_guest_progress(jsonb, jsonb, text);
DROP FUNCTION IF EXISTS public.complete_lesson(text, double precision, jsonb, jsonb, text, double precision, text);
DROP FUNCTION IF EXISTS public.submit_exam_attempt(text, double precision, jsonb, boolean, text);
DROP FUNCTION IF EXISTS public.submit_placement_attempt(text, public.cefr_code, jsonb, boolean, text);
DROP FUNCTION IF EXISTS public.record_practice_activity(text, text, public.cefr_code, double precision, integer, jsonb, text);
DROP FUNCTION IF EXISTS public.record_writing_submission(text, public.cefr_code, text, jsonb, double precision, integer, text);
DROP FUNCTION IF EXISTS public.record_speaking_session(text, public.cefr_code, jsonb, jsonb, integer, double precision, integer, text);
DROP FUNCTION IF EXISTS public.record_srs_review_xp(boolean);
DROP FUNCTION IF EXISTS public.resolve_mistake_and_award(text);
DROP FUNCTION IF EXISTS public.consume_ai_tutor_quota(integer, text);

-- 1. complete_lesson(p_user_id, ...)
CREATE OR REPLACE FUNCTION public.complete_lesson(
  p_user_id uuid,
  p_lesson_id text,
  p_score double precision,
  p_mistakes jsonb DEFAULT '[]'::jsonb,
  p_srs_items jsonb DEFAULT '[]'::jsonb,
  p_next_unit_id text DEFAULT NULL,
  p_min_checkpoint_score double precision DEFAULT 0.8,
  p_fallback_name text DEFAULT 'Nxënës'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := p_user_id;
  v_unit_id text;
  v_lesson_type public.lesson_type;
  v_lesson_xp integer;
  v_score double precision;
  v_min_score double precision;
  v_existing_best double precision := 0;
  v_existing_attempts integer := 0;
  v_is_review boolean := false;
  v_base_xp integer;
  v_perfect_bonus integer;
  v_total_xp integer;
  v_streak integer;
  v_is_checkpoint boolean;
  v_checkpoint_passed boolean;
  v_next_status public.unit_progress_status;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;

  SELECT l.unit_id, l.type, l.xp
  INTO v_unit_id, v_lesson_type, v_lesson_xp
  FROM public.lessons l
  WHERE l.id = p_lesson_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lesson not found: %', p_lesson_id;
  END IF;

  v_score := LEAST(1.0, GREATEST(0.0, coalesce(p_score, 0.0)));
  v_min_score := LEAST(1.0, GREATEST(0.5, coalesce(p_min_checkpoint_score, 0.8)));

  PERFORM public._ensure_profile(v_uid, p_fallback_name);

  SELECT ulp.best_score, ulp.attempts
  INTO v_existing_best, v_existing_attempts
  FROM public.user_lesson_progress ulp
  WHERE ulp.user_id = v_uid AND ulp.lesson_id = p_lesson_id
  FOR UPDATE;

  IF FOUND THEN
    v_is_review := true;
    v_base_xp := GREATEST(5, round(v_lesson_xp * 0.5)::integer);
  ELSE
    v_is_review := false;
    v_base_xp := GREATEST(5, v_lesson_xp);
  END IF;

  v_perfect_bonus := CASE WHEN v_score >= 1.0 THEN 5 ELSE 0 END;
  v_total_xp := v_base_xp + v_perfect_bonus;

  INSERT INTO public.user_lesson_progress (user_id, lesson_id, status, best_score, attempts, completed_at)
  VALUES (v_uid, p_lesson_id, 'completed', v_score, 1, now())
  ON CONFLICT (user_id, lesson_id) DO UPDATE SET
    status = 'completed',
    best_score = GREATEST(public.user_lesson_progress.best_score, EXCLUDED.best_score),
    attempts = public.user_lesson_progress.attempts + 1,
    completed_at = now();

  v_streak := public._bump_streak_and_xp(v_uid, v_total_xp, 'lesson:' || p_lesson_id);

  IF jsonb_typeof(p_mistakes) = 'array' AND jsonb_array_length(p_mistakes) > 0 THEN
    INSERT INTO public.mistakes (user_id, exercise_id, error_tag, user_answer)
    SELECT
      v_uid,
      elem->>'exerciseId',
      coalesce(nullif(elem->>'errorTag', ''), 'GENERAL'),
      coalesce(elem->'userAnswer', 'null'::jsonb)
    FROM jsonb_array_elements(p_mistakes) AS elem
    WHERE nullif(elem->>'exerciseId', '') IS NOT NULL;
  END IF;

  IF jsonb_typeof(p_srs_items) = 'array' AND jsonb_array_length(p_srs_items) > 0 THEN
    INSERT INTO public.srs_cards (
      user_id, item_type, item_id, due, stability, difficulty, elapsed_days, scheduled_days, reps, lapses, state
    )
    SELECT
      v_uid,
      (elem->>'itemType')::public.srs_item_type,
      elem->>'itemId',
      now(), 0, 0, 0, 0, 0, 0, 0
    FROM jsonb_array_elements(p_srs_items) AS elem
    WHERE (elem->>'itemType') IN ('vocab', 'phrase')
      AND nullif(elem->>'itemId', '') IS NOT NULL
    ON CONFLICT (user_id, item_type, item_id) DO NOTHING;
  END IF;

  v_is_checkpoint := (v_lesson_type = 'checkpoint');
  v_checkpoint_passed := CASE WHEN v_is_checkpoint THEN (v_score >= v_min_score) ELSE false END;

  IF v_is_checkpoint AND v_checkpoint_passed THEN
    INSERT INTO public.user_unit_progress (user_id, unit_id, status, crowns)
    VALUES (v_uid, v_unit_id, CASE WHEN v_score >= 1.0 THEN 'mastered'::public.unit_progress_status ELSE 'done'::public.unit_progress_status END, 1)
    ON CONFLICT (user_id, unit_id) DO UPDATE SET
      status = CASE
        WHEN EXCLUDED.status = 'mastered'::public.unit_progress_status OR public.user_unit_progress.status = 'mastered'::public.unit_progress_status
          THEN 'mastered'::public.unit_progress_status
        ELSE 'done'::public.unit_progress_status
      END,
      crowns = GREATEST(public.user_unit_progress.crowns, 1);

    IF p_next_unit_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.units u WHERE u.id = p_next_unit_id) THEN
      SELECT uup.status INTO v_next_status
      FROM public.user_unit_progress uup
      WHERE uup.user_id = v_uid AND uup.unit_id = p_next_unit_id;

      IF NOT FOUND OR v_next_status = 'locked' THEN
        INSERT INTO public.user_unit_progress (user_id, unit_id, status)
        VALUES (v_uid, p_next_unit_id, 'active')
        ON CONFLICT (user_id, unit_id) DO UPDATE SET
          status = CASE WHEN public.user_unit_progress.status = 'locked' THEN 'active'::public.unit_progress_status ELSE public.user_unit_progress.status END;
      END IF;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'xp_earned', v_total_xp,
    'perfect_bonus', v_perfect_bonus,
    'streak_current', v_streak,
    'is_checkpoint', v_is_checkpoint,
    'checkpoint_passed', v_checkpoint_passed
  );
END;
$$;

REVOKE ALL ON FUNCTION public.complete_lesson(uuid, text, double precision, jsonb, jsonb, text, double precision, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_lesson(uuid, text, double precision, jsonb, jsonb, text, double precision, text) TO service_role;

-- 2. submit_exam_attempt(p_user_id, ...)
CREATE OR REPLACE FUNCTION public.submit_exam_attempt(
  p_user_id uuid,
  p_test_id text,
  p_overall_score double precision,
  p_per_skill_scores jsonb,
  p_passed boolean,
  p_fallback_name text DEFAULT 'Nxënës'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := p_user_id;
  v_cefr public.cefr_code;
  v_config jsonb;
  v_base_xp integer;
  v_xp integer;
  v_score double precision;
  v_streak integer;
  v_existing_level public.cefr_code;
  v_promoted public.cefr_code;
  v_order text[] := ARRAY['A1','A2','B1','B2','C1','C2'];
  v_sk text;
  v_holder_name text;
  v_cert_id uuid := NULL;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;

  SELECT t.cefr, t.config
  INTO v_cefr, v_config
  FROM public.tests t
  WHERE t.id = p_test_id AND t.kind = 'level_exam';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Exam test not found: %', p_test_id;
  END IF;

  v_score := LEAST(1.0, GREATEST(0.0, coalesce(p_overall_score, 0.0)));
  v_base_xp := LEAST(200, GREATEST(15, coalesce((v_config->>'xp')::integer, 80)));
  v_xp := CASE WHEN coalesce(p_passed, false) THEN v_base_xp ELSE GREATEST(15, round(v_base_xp * 0.25)::integer) END;

  PERFORM public._ensure_profile(v_uid, p_fallback_name);

  SELECT p.current_level, p.display_name
  INTO v_existing_level, v_holder_name
  FROM public.profiles p
  WHERE p.user_id = v_uid;

  IF coalesce(p_passed, false) THEN
    v_promoted := CASE v_cefr
      WHEN 'A1' THEN 'A2'::public.cefr_code
      WHEN 'A2' THEN 'B1'::public.cefr_code
      WHEN 'B1' THEN 'B2'::public.cefr_code
      WHEN 'B2' THEN 'C1'::public.cefr_code
      ELSE 'C2'::public.cefr_code
    END;

    IF array_position(v_order, v_promoted::text) > array_position(v_order, v_existing_level::text) THEN
      PERFORM set_config('app.allow_level_update', 'on', true);
      UPDATE public.profiles SET current_level = v_promoted WHERE user_id = v_uid;
    END IF;

    INSERT INTO public.certificates (
      user_id, test_id, cefr, overall_score, per_skill_scores, holder_name, issued_at
    )
    VALUES (
      v_uid,
      p_test_id,
      v_cefr,
      v_score,
      coalesce(p_per_skill_scores, '{}'::jsonb),
      coalesce(nullif(btrim(v_holder_name), ''), 'Nxënës'),
      now()
    )
    ON CONFLICT (user_id, test_id) DO UPDATE SET
      overall_score = GREATEST(public.certificates.overall_score, EXCLUDED.overall_score),
      per_skill_scores = CASE
        WHEN EXCLUDED.overall_score >= public.certificates.overall_score THEN EXCLUDED.per_skill_scores
        ELSE public.certificates.per_skill_scores
      END,
      holder_name = EXCLUDED.holder_name
    RETURNING id INTO v_cert_id;
  END IF;

  INSERT INTO public.test_attempts (user_id, test_id, per_skill_scores, passed)
  VALUES (v_uid, p_test_id, coalesce(p_per_skill_scores, '{}'::jsonb) || jsonb_build_object('overall', v_score), coalesce(p_passed, false));

  FOREACH v_sk IN ARRAY ARRAY['vocab', 'grammar', 'reading', 'listening', 'writing']
  LOOP
    INSERT INTO public.skill_scores (user_id, skill, cefr_estimate, score, updated_at)
    VALUES (
      v_uid,
      v_sk::public.skill_type,
      v_cefr,
      LEAST(1.0, GREATEST(0.0, coalesce((p_per_skill_scores->>v_sk)::double precision, 0.0))),
      now()
    )
    ON CONFLICT (user_id, skill) DO UPDATE SET
      cefr_estimate = EXCLUDED.cefr_estimate,
      score = EXCLUDED.score,
      updated_at = EXCLUDED.updated_at;
  END LOOP;

  v_streak := public._bump_streak_and_xp(v_uid, v_xp, 'exam:' || p_test_id);

  RETURN jsonb_build_object(
    'xp_earned', v_xp,
    'streak_current', v_streak,
    'certificate_id', v_cert_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_exam_attempt(uuid, text, double precision, jsonb, boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_exam_attempt(uuid, text, double precision, jsonb, boolean, text) TO service_role;

-- 3. submit_placement_attempt(p_user_id, ...)
CREATE OR REPLACE FUNCTION public.submit_placement_attempt(
  p_user_id uuid,
  p_test_id text,
  p_estimated_cefr public.cefr_code,
  p_per_skill_scores jsonb,
  p_passed boolean,
  p_fallback_name text DEFAULT 'Nxënës'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := p_user_id;
  v_config jsonb;
  v_xp integer;
  v_streak integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;

  SELECT t.config INTO v_config
  FROM public.tests t
  WHERE t.id = p_test_id AND t.kind = 'placement';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Placement test not found: %', p_test_id;
  END IF;

  v_xp := LEAST(100, GREATEST(10, coalesce((v_config->>'xp')::integer, 45)));

  PERFORM public._ensure_profile(v_uid, p_fallback_name);

  PERFORM set_config('app.allow_level_update', 'on', true);
  UPDATE public.profiles
  SET current_level = p_estimated_cefr
  WHERE user_id = v_uid;

  INSERT INTO public.test_attempts (user_id, test_id, per_skill_scores, passed)
  VALUES (v_uid, p_test_id, coalesce(p_per_skill_scores, '{}'::jsonb), coalesce(p_passed, false));

  v_streak := public._bump_streak_and_xp(v_uid, v_xp, 'placement:' || p_test_id);

  RETURN jsonb_build_object(
    'xp_earned', v_xp,
    'streak_current', v_streak
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_placement_attempt(uuid, text, public.cefr_code, jsonb, boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_placement_attempt(uuid, text, public.cefr_code, jsonb, boolean, text) TO service_role;

-- 4. record_practice_activity(p_user_id, ...)
CREATE OR REPLACE FUNCTION public.record_practice_activity(
  p_user_id uuid,
  p_kind text,
  p_item_id text,
  p_cefr public.cefr_code,
  p_score double precision,
  p_xp integer,
  p_phoneme_scores jsonb DEFAULT NULL,
  p_fallback_name text DEFAULT 'Nxënës'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := p_user_id;
  v_score double precision;
  v_xp integer;
  v_skill public.skill_type;
  v_streak integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;
  IF p_kind NOT IN ('reading', 'dialogue', 'pron') THEN
    RAISE EXCEPTION 'Invalid practice kind';
  END IF;

  v_score := LEAST(1.0, GREATEST(0.0, coalesce(p_score, 0.0)));
  v_xp := LEAST(60, GREATEST(5, coalesce(p_xp, 15)));

  PERFORM public._ensure_profile(v_uid, p_fallback_name);

  IF p_kind = 'pron' THEN
    INSERT INTO public.pron_attempts (user_id, drill_id, overall, phoneme_scores)
    VALUES (v_uid, p_item_id, v_score, coalesce(p_phoneme_scores, '{}'::jsonb));
    v_skill := 'speaking'::public.skill_type;
  ELSIF p_kind = 'reading' THEN
    v_skill := 'reading'::public.skill_type;
  ELSE
    v_skill := 'listening'::public.skill_type;
  END IF;

  INSERT INTO public.skill_scores (user_id, skill, cefr_estimate, score, updated_at)
  VALUES (v_uid, v_skill, p_cefr, v_score, now())
  ON CONFLICT (user_id, skill) DO UPDATE SET
    cefr_estimate = EXCLUDED.cefr_estimate,
    score = EXCLUDED.score,
    updated_at = EXCLUDED.updated_at;

  v_streak := public._bump_streak_and_xp(v_uid, v_xp, 'practice:' || p_kind || ':' || p_item_id);

  RETURN jsonb_build_object(
    'xp_earned', v_xp,
    'streak_current', v_streak
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_practice_activity(uuid, text, text, public.cefr_code, double precision, integer, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_practice_activity(uuid, text, text, public.cefr_code, double precision, integer, jsonb, text) TO service_role;

-- 5. record_writing_submission(p_user_id, ...)
CREATE OR REPLACE FUNCTION public.record_writing_submission(
  p_user_id uuid,
  p_prompt_id text,
  p_cefr public.cefr_code,
  p_text text,
  p_feedback jsonb,
  p_score double precision,
  p_xp integer,
  p_fallback_name text DEFAULT 'Nxënës'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := p_user_id;
  v_score double precision;
  v_xp integer;
  v_streak integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.writing_prompts wp WHERE wp.id = p_prompt_id) THEN
    RAISE EXCEPTION 'Writing prompt not found: %', p_prompt_id;
  END IF;

  v_score := LEAST(1.0, GREATEST(0.0, coalesce(p_score, 0.0)));
  v_xp := LEAST(60, GREATEST(5, coalesce(p_xp, 20)));

  PERFORM public._ensure_profile(v_uid, p_fallback_name);

  INSERT INTO public.writing_submissions (user_id, prompt_id, text, ai_feedback, score)
  VALUES (v_uid, p_prompt_id, p_text, coalesce(p_feedback, '{}'::jsonb), v_score);

  INSERT INTO public.skill_scores (user_id, skill, cefr_estimate, score, updated_at)
  VALUES (v_uid, 'writing'::public.skill_type, p_cefr, v_score, now())
  ON CONFLICT (user_id, skill) DO UPDATE SET
    cefr_estimate = EXCLUDED.cefr_estimate,
    score = EXCLUDED.score,
    updated_at = EXCLUDED.updated_at;

  v_streak := public._bump_streak_and_xp(v_uid, v_xp, 'practice:writing:' || p_prompt_id);

  RETURN jsonb_build_object(
    'xp_earned', v_xp,
    'streak_current', v_streak
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_writing_submission(uuid, text, public.cefr_code, text, jsonb, double precision, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_writing_submission(uuid, text, public.cefr_code, text, jsonb, double precision, integer, text) TO service_role;

-- 6. record_speaking_session(p_user_id, ...)
CREATE OR REPLACE FUNCTION public.record_speaking_session(
  p_user_id uuid,
  p_scenario_id text,
  p_cefr public.cefr_code,
  p_transcript jsonb,
  p_feedback jsonb,
  p_duration_s integer,
  p_score double precision,
  p_xp integer,
  p_fallback_name text DEFAULT 'Nxënës'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := p_user_id;
  v_score double precision;
  v_xp integer;
  v_duration integer;
  v_streak integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.speaking_scenarios ss WHERE ss.id = p_scenario_id) THEN
    RAISE EXCEPTION 'Speaking scenario not found: %', p_scenario_id;
  END IF;

  v_score := LEAST(1.0, GREATEST(0.0, coalesce(p_score, 0.0)));
  v_xp := LEAST(60, GREATEST(5, coalesce(p_xp, 20)));
  v_duration := LEAST(3600, GREATEST(0, coalesce(p_duration_s, 0)));

  PERFORM public._ensure_profile(v_uid, p_fallback_name);

  INSERT INTO public.speaking_sessions (user_id, scenario_id, transcript, feedback, duration_s)
  VALUES (v_uid, p_scenario_id, coalesce(p_transcript, '[]'::jsonb), coalesce(p_feedback, '{}'::jsonb), v_duration);

  INSERT INTO public.skill_scores (user_id, skill, cefr_estimate, score, updated_at)
  VALUES (v_uid, 'speaking'::public.skill_type, p_cefr, v_score, now())
  ON CONFLICT (user_id, skill) DO UPDATE SET
    cefr_estimate = EXCLUDED.cefr_estimate,
    score = EXCLUDED.score,
    updated_at = EXCLUDED.updated_at;

  v_streak := public._bump_streak_and_xp(v_uid, v_xp, 'practice:speaking:' || p_scenario_id);

  RETURN jsonb_build_object(
    'xp_earned', v_xp,
    'streak_current', v_streak
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_speaking_session(uuid, text, public.cefr_code, jsonb, jsonb, integer, double precision, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_speaking_session(uuid, text, public.cefr_code, jsonb, jsonb, integer, double precision, integer, text) TO service_role;

-- 7. record_srs_review_xp(p_user_id, ...)
CREATE OR REPLACE FUNCTION public.record_srs_review_xp(
  p_user_id uuid,
  p_award_xp boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := p_user_id;
  v_xp integer;
  v_streak integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;

  IF coalesce(p_award_xp, false) THEN
    v_xp := 2;
    v_streak := public._bump_streak_and_xp(v_uid, v_xp, 'srs_review');
  ELSE
    v_xp := 0;
    SELECT coalesce(s.current, 0) INTO v_streak FROM public.streaks s WHERE s.user_id = v_uid;
    v_streak := coalesce(v_streak, 0);
  END IF;

  RETURN jsonb_build_object(
    'xp_earned', v_xp,
    'streak_current', v_streak
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_srs_review_xp(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_srs_review_xp(uuid, boolean) TO service_role;

-- 8. resolve_mistake_and_award(p_user_id, ...)
CREATE OR REPLACE FUNCTION public.resolve_mistake_and_award(
  p_user_id uuid,
  p_exercise_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := p_user_id;
  v_updated integer := 0;
  v_xp integer := 0;
  v_streak integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;

  UPDATE public.mistakes
  SET resolved = true
  WHERE user_id = v_uid
    AND exercise_id = p_exercise_id
    AND resolved = false;

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  IF v_updated > 0 THEN
    v_xp := 3;
    v_streak := public._bump_streak_and_xp(v_uid, v_xp, 'mistake_resolved');
  ELSE
    SELECT coalesce(s.current, 0) INTO v_streak FROM public.streaks s WHERE s.user_id = v_uid;
    v_streak := coalesce(v_streak, 0);
  END IF;

  RETURN jsonb_build_object(
    'resolved_count', v_updated,
    'xp_earned', v_xp,
    'streak_current', v_streak
  );
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_mistake_and_award(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_mistake_and_award(uuid, text) TO service_role;

-- 9. consume_ai_tutor_quota(p_user_id, ...)
CREATE OR REPLACE FUNCTION public.consume_ai_tutor_quota(
  p_user_id uuid,
  p_daily_limit integer DEFAULT 30,
  p_fallback_name text DEFAULT 'Nxënës'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := p_user_id;
  v_today date := (now() AT TIME ZONE 'utc')::date;
  v_limit integer := LEAST(200, GREATEST(1, coalesce(p_daily_limit, 30)));
  v_used integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;

  PERFORM public._ensure_profile(v_uid, p_fallback_name);

  INSERT INTO public.ai_usage (user_id, usage_date, request_count)
  VALUES (v_uid, v_today, 0)
  ON CONFLICT (user_id, usage_date) DO NOTHING;

  SELECT u.request_count INTO v_used
  FROM public.ai_usage u
  WHERE u.user_id = v_uid AND u.usage_date = v_today
  FOR UPDATE;

  IF v_used >= v_limit THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'used', v_used,
      'limit', v_limit,
      'remaining', 0
    );
  END IF;

  UPDATE public.ai_usage
  SET request_count = request_count + 1,
      updated_at = now()
  WHERE user_id = v_uid AND usage_date = v_today
  RETURNING request_count INTO v_used;

  RETURN jsonb_build_object(
    'allowed', true,
    'used', v_used,
    'limit', v_limit,
    'remaining', GREATEST(0, v_limit - v_used)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.consume_ai_tutor_quota(uuid, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_ai_tutor_quota(uuid, integer, text) TO service_role;
