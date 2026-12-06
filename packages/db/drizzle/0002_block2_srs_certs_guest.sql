-- ============================================================================
-- AlEng 0002: SRS learning_steps, Verifiable Certificates, Guest Migration & A1 U01 Pilot Seed
-- ============================================================================

ALTER TABLE public.srs_cards
  ADD COLUMN IF NOT EXISTS learning_steps integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  test_id text NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  cefr public.cefr_code NOT NULL,
  overall_score double precision NOT NULL,
  per_skill_scores jsonb NOT NULL,
  holder_name text NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT certificates_user_test_unique UNIQUE (user_id, test_id)
);

CREATE INDEX IF NOT EXISTS certificates_user_id_idx ON public.certificates (user_id);

ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "certificates_owner_select" ON public.certificates;
CREATE POLICY "certificates_owner_select" ON public.certificates
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.get_public_certificate(
  p_cert_id uuid
)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'id', c.id,
    'test_id', c.test_id,
    'cefr', c.cefr,
    'overall_score', c.overall_score,
    'per_skill_scores', c.per_skill_scores,
    'holder_name', c.holder_name,
    'issued_at', c.issued_at
  )
  FROM public.certificates c
  WHERE c.id = p_cert_id
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_public_certificate(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_certificate(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_exam_attempt(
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
  v_uid uuid := auth.uid();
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
    RAISE EXCEPTION 'Not authenticated';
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

REVOKE ALL ON FUNCTION public.submit_exam_attempt(text, double precision, jsonb, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_exam_attempt(text, double precision, jsonb, boolean, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.migrate_guest_progress(
  p_completed_lessons jsonb DEFAULT '[]'::jsonb,
  p_srs_items jsonb DEFAULT '[]'::jsonb,
  p_fallback_name text DEFAULT 'Nxënës'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_elem jsonb;
  v_lesson_id text;
  v_best_score double precision;
  v_lesson_xp integer;
  v_migrated_lessons integer := 0;
  v_migrated_srs integer := 0;
  v_total_xp integer := 0;
  v_streak integer := 0;
  v_count integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  PERFORM public._ensure_profile(v_uid, p_fallback_name);

  IF jsonb_typeof(p_completed_lessons) = 'array' THEN
    FOR v_elem IN
      SELECT value FROM jsonb_array_elements(p_completed_lessons) LIMIT 20
    LOOP
      v_lesson_id := v_elem->>'lessonId';
      IF v_lesson_id IS NULL THEN
        CONTINUE;
      END IF;

      SELECT l.xp INTO v_lesson_xp FROM public.lessons l WHERE l.id = v_lesson_id;
      IF NOT FOUND THEN
        CONTINUE;
      END IF;

      IF EXISTS (
        SELECT 1 FROM public.user_lesson_progress ulp
        WHERE ulp.user_id = v_uid AND ulp.lesson_id = v_lesson_id
      ) THEN
        CONTINUE;
      END IF;

      v_best_score := LEAST(1.0, GREATEST(0.0, coalesce((v_elem->>'bestScore')::double precision, 0.0)));

      INSERT INTO public.user_lesson_progress (
        user_id, lesson_id, status, best_score, attempts, completed_at
      )
      VALUES (
        v_uid, v_lesson_id, 'completed', v_best_score, 1, now()
      )
      ON CONFLICT (user_id, lesson_id) DO NOTHING;

      GET DIAGNOSTICS v_count = ROW_COUNT;
      IF v_count > 0 THEN
        v_migrated_lessons := v_migrated_lessons + 1;
        v_total_xp := v_total_xp + LEAST(30, GREATEST(5, v_lesson_xp));
      END IF;
    END LOOP;
  END IF;

  v_total_xp := LEAST(300, v_total_xp);
  IF v_total_xp > 0 THEN
    v_streak := public._bump_streak_and_xp(v_uid, v_total_xp, 'guest_migration');
  ELSE
    SELECT coalesce(s.current, 0) INTO v_streak FROM public.streaks s WHERE s.user_id = v_uid;
    v_streak := coalesce(v_streak, 0);
  END IF;

  IF jsonb_typeof(p_srs_items) = 'array' AND jsonb_array_length(p_srs_items) > 0 THEN
    INSERT INTO public.srs_cards (
      user_id, item_type, item_id, due, stability, difficulty, elapsed_days, scheduled_days, learning_steps, reps, lapses, state
    )
    SELECT
      v_uid,
      (elem->>'itemType')::public.srs_item_type,
      elem->>'itemId',
      now(), 0, 0, 0, 0, 0, 0, 0, 0
    FROM (
      SELECT value AS elem FROM jsonb_array_elements(p_srs_items) LIMIT 50
    ) s
    WHERE (elem->>'itemType') IN ('vocab', 'phrase')
      AND nullif(elem->>'itemId', '') IS NOT NULL
    ON CONFLICT (user_id, item_type, item_id) DO NOTHING;

    GET DIAGNOSTICS v_migrated_srs = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object(
    'migrated_lessons', v_migrated_lessons,
    'migrated_srs', v_migrated_srs,
    'xp_earned', v_total_xp,
    'streak_current', v_streak
  );
END;
$$;

REVOKE ALL ON FUNCTION public.migrate_guest_progress(jsonb, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.migrate_guest_progress(jsonb, jsonb, text) TO authenticated;

-- Sync pilot A1 Unit 1 expanded lesson IDs & ordering
UPDATE public.lessons SET "order" = 3 WHERE id = 'a1-u01-l02-grammar';
UPDATE public.lessons SET "order" = 5 WHERE id = 'a1-u01-l03-phrases';
UPDATE public.lessons SET "order" = 6 WHERE id = 'a1-u01-l04-checkpoint';

INSERT INTO public.lessons (id, unit_id, "order", type, est_minutes, xp)
VALUES
  ('a1-u01-l01b-vocab-extra', 'a1-u01-hello', 2, 'vocab', 5, 20),
  ('a1-u01-l02b-grammar-practice', 'a1-u01-hello', 4, 'grammar', 5, 20)
ON CONFLICT (id) DO UPDATE SET
  unit_id = EXCLUDED.unit_id,
  "order" = EXCLUDED."order",
  type = EXCLUDED.type,
  est_minutes = EXCLUDED.est_minutes,
  xp = EXCLUDED.xp;
