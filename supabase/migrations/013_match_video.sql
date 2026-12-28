-- For the match page's link to the match in the YouTube stream. The times are saved when scoring
-- starts and ends; video_url opens the stream where the match begins.
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ended_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS video_url TEXT;
