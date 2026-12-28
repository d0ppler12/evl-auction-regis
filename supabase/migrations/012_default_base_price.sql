-- New players start at 1,000 base points.
ALTER TABLE public.players ALTER COLUMN base_price SET DEFAULT 1000;
