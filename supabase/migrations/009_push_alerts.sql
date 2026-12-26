-- Phones that asked for alerts. No team means alerts for every team.
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  team_id UUID REFERENCES public.teams(id) ON DELETE CASCADE,
  match_alerts BOOLEAN NOT NULL,
  sold_alerts BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Alerts already sent, so a repeated delivery never alerts anyone twice.
CREATE TABLE IF NOT EXISTS public.sent_alerts (
  key TEXT PRIMARY KEY,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
