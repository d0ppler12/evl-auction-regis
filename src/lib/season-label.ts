"use client";

import { fetchCached } from "@/lib/client-cache";

const DEFAULT_SEASON_LABEL = "EVL 4.0";

export async function getSeasonLabel(): Promise<string> {
  try {
    const settings = await fetchCached<{ current_season_label?: string }>(
      "/api/public/settings",
      { staleTimeMs: 120_000 }
    );
    return settings.current_season_label || DEFAULT_SEASON_LABEL;
  } catch {
    return DEFAULT_SEASON_LABEL;
  }
}
