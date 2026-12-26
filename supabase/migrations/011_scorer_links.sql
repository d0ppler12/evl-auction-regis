-- Private links that let a volunteer score one match. Deleting a row turns its link off.
-- Kept apart from matches, whose rows are sent to every visitor.
CREATE TABLE IF NOT EXISTS public.scorer_links (
  match_id UUID PRIMARY KEY REFERENCES public.matches(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
