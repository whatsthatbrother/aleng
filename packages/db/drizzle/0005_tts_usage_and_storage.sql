-- ============================================================================
-- AlEng 0005: Persistent TTS Hourly Quota & Storage Bucket (tts-audio)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tts_usage (
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  usage_hour timestamptz NOT NULL,
  request_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, usage_hour)
);

ALTER TABLE public.tts_usage ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.consume_tts_quota(
  p_user_id uuid,
  p_hourly_limit integer DEFAULT 60,
  p_fallback_name text DEFAULT 'Nxënës'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := p_user_id;
  v_hour timestamptz := date_trunc('hour', now());
  v_limit integer := LEAST(500, GREATEST(1, coalesce(p_hourly_limit, 60)));
  v_used integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;

  PERFORM public._ensure_profile(v_uid, p_fallback_name);

  INSERT INTO public.tts_usage (user_id, usage_hour, request_count)
  VALUES (v_uid, v_hour, 0)
  ON CONFLICT (user_id, usage_hour) DO NOTHING;

  SELECT u.request_count INTO v_used
  FROM public.tts_usage u
  WHERE u.user_id = v_uid AND u.usage_hour = v_hour
  FOR UPDATE;

  IF v_used >= v_limit THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'used', v_used,
      'limit', v_limit,
      'remaining', 0
    );
  END IF;

  UPDATE public.tts_usage
  SET request_count = request_count + 1,
      updated_at = now()
  WHERE user_id = v_uid AND usage_hour = v_hour
  RETURNING request_count INTO v_used;

  RETURN jsonb_build_object(
    'allowed', true,
    'used', v_used,
    'limit', v_limit,
    'remaining', GREATEST(0, v_limit - v_used)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.consume_tts_quota(uuid, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_tts_quota(uuid, integer, text) TO service_role;

INSERT INTO storage.buckets (id, name, public)
VALUES ('tts-audio', 'tts-audio', false)
ON CONFLICT (id) DO NOTHING;
