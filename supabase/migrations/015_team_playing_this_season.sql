-- Teams that sit out a season are switched off instead of deleted, so past seasons, match history
-- and player profiles keep them.
ALTER TABLE public.teams
  ADD COLUMN IF NOT EXISTS playing_this_season BOOLEAN NOT NULL DEFAULT TRUE;
