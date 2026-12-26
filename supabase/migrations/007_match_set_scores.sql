-- Keep the points of every finished set, e.g. [{"a": 25, "b": 21}, {"a": 19, "b": 25}].
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS set_scores JSONB NOT NULL DEFAULT '[]'::jsonb;
