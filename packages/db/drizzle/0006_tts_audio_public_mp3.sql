-- ============================================================================
-- AlEng 0006: Make tts-audio Storage bucket public & allow compressed MP3/Opus
-- ============================================================================
-- Public read via Supabase Storage CDN (/storage/v1/object/public/tts-audio/...)
-- so /api/ai/tts returns the public URL without proxying audio bytes through
-- serverless functions. Writes remain restricted to service_role only.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'tts-audio',
  'tts-audio',
  true,
  5242880,
  ARRAY['audio/mpeg', 'audio/ogg', 'audio/opus', 'audio/wav']
)
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;
