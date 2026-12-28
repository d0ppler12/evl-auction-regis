-- Players who register after registration_limit places are taken wait with status 'waitlisted',
-- in order of season_registered_at. It stays empty for entries made before the waitlist existed.
ALTER TABLE public.league_settings
  ADD COLUMN IF NOT EXISTS registration_limit INTEGER NOT NULL DEFAULT 98;
ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS season_registered_at TIMESTAMPTZ;
