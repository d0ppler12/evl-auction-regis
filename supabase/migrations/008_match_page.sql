-- For the match page's graph: who won each point, one string per set, e.g. ["aabab", "ba"].
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS point_log JSONB NOT NULL DEFAULT '[]'::jsonb;
