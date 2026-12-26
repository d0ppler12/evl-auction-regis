-- For the match page: who won each point, one string per set, e.g. ["aabab", "ba"],
-- and a link to the match's YouTube recording.
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS point_log JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS video_url TEXT;
