-- How many players each team buys in the auction (a playing owner is extra). Sets the maximum bid.
ALTER TABLE public.league_settings
  ADD COLUMN IF NOT EXISTS squad_size INTEGER NOT NULL DEFAULT 7;
