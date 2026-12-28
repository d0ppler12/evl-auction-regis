-- For the match page's links to the match in the YouTube stream. The times are saved at the
-- first point and when the match ends. video_urls has one link per stream that shows the match, in order.
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ended_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS video_urls JSONB NOT NULL DEFAULT '[]'::jsonb;
