-- The Teams page shows only franchise and owner names until an admin publishes the squads.
ALTER TABLE public.league_settings
  ADD COLUMN IF NOT EXISTS squads_published BOOLEAN NOT NULL DEFAULT FALSE;
