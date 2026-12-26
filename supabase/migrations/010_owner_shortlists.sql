-- The player record of each team's owner. Kept apart from teams, whose rows are sent to
-- public pages, so it never reaches visitors.
CREATE TABLE IF NOT EXISTS public.team_owners (
  team_id UUID PRIMARY KEY REFERENCES public.teams(id) ON DELETE CASCADE,
  player_id UUID NOT NULL UNIQUE REFERENCES public.players(id) ON DELETE CASCADE
);

-- Players an owner privately wants. It belongs to the owner, not the team, so a new owner
-- never sees the previous one's choices.
CREATE TABLE IF NOT EXISTS public.owner_shortlists (
  owner_player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_player_id, player_id)
);
