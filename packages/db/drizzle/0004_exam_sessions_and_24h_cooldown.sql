-- ============================================================================
-- AlEng 0004: Exam Sessions & 24h Cooldown Enforcement in submit_exam_attempt
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.exam_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  test_id text NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  question_ids text[] NOT NULL,
  option_orders jsonb NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz
);

CREATE INDEX IF NOT EXISTS exam_sessions_user_test_idx
  ON public.exam_sessions (user_id, test_id, started_at DESC);

ALTER TABLE public.exam_sessions ENABLE ROW LEVEL SECURITY;

DROP FUNCTION IF EXISTS public.submit_exam_attempt(uuid, text, double precision, jsonb, boolean, text);

CREATE OR REPLACE FUNCTION public.submit_exam_attempt(
  p_user_id uuid,
  p_test_id text,
  p_overall_score double precision,
  p_per_skill_scores jsonb,
  p_passed boolean,
  p_fallback_name text DEFAULT 'Nxënës',
  p_session_id uuid DEFAULT NULL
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
  v_last_passed boolean;
  v_last_created_at timestamptz;
  v_session_submitted_at timestamptz;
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

  PERFORM public._ensure_profile(v_uid, p_fallback_name);

  -- Serialize concurrent submissions for this user and lock latest attempt
  SELECT p.current_level, p.display_name
  INTO v_existing_level, v_holder_name
  FROM public.profiles p
  WHERE p.user_id = v_uid
  FOR UPDATE;

  SELECT ta.passed, ta.created_at
  INTO v_last_passed, v_last_created_at
  FROM public.test_attempts ta
  WHERE ta.user_id = v_uid AND ta.test_id = p_test_id
  ORDER BY ta.created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF v_last_created_at IS NOT NULL
     AND NOT coalesce(v_last_passed, false)
     AND v_last_created_at > now() - interval '24 hours' THEN
    RAISE EXCEPTION 'EXAM_COOLDOWN_ACTIVE: Duhet të presësh 24 orë pas një tentative të dështuar.';
  END IF;

  IF p_session_id IS NOT NULL THEN
    SELECT es.submitted_at
    INTO v_session_submitted_at
    FROM public.exam_sessions es
    WHERE es.id = p_session_id
      AND es.user_id = v_uid
      AND es.test_id = p_test_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'EXAM_SESSION_NOT_FOUND';
    END IF;

    IF v_session_submitted_at IS NOT NULL THEN
      RAISE EXCEPTION 'EXAM_SESSION_ALREADY_SUBMITTED';
    END IF;

    UPDATE public.exam_sessions
    SET submitted_at = now()
    WHERE id = p_session_id;
  END IF;

  v_score := LEAST(1.0, GREATEST(0.0, coalesce(p_overall_score, 0.0)));
  v_base_xp := LEAST(200, GREATEST(15, coalesce((v_config->>'xp')::integer, 80)));
  v_xp := CASE WHEN coalesce(p_passed, false) THEN v_base_xp ELSE GREATEST(15, round(v_base_xp * 0.25)::integer) END;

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

REVOKE ALL ON FUNCTION public.submit_exam_attempt(uuid, text, double precision, jsonb, boolean, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_exam_attempt(uuid, text, double precision, jsonb, boolean, text, uuid) TO service_role;
