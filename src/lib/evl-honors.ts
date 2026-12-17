export interface EvlHonorBadge {
  label: string;
  shortLabel: string;
  tone: "winner" | "runner-up";
  season?: string;
}

export interface PlayerSeasonEntry {
  season: string;
  team_id: string | null;
  team_name: string;
  team_logo_url?: string | null;
  sold_price: number | null;
  honor?: string | null;
}

/**
 * Returns the championship honor badge for a single season + team fallback.
 */
export function getEvl3Honor(teamName?: string | null): EvlHonorBadge | null {
  const normalized = (teamName || "").trim().toUpperCase();
  if (!normalized) return null;

  if (normalized === "SPARTANS") {
    return {
      label: "Winner of EVL 3.0",
      shortLabel: "Winner · EVL 3.0",
      tone: "winner",
      season: "EVL 3.0",
    };
  }

  if (normalized === "SUPER SPIKERS") {
    return {
      label: "Runners Up of EVL 3.0",
      shortLabel: "Runners Up · EVL 3.0",
      tone: "runner-up",
      season: "EVL 3.0",
    };
  }

  return null;
}

/**
 * Resolves all earned honors across a player's multi-season history (newest first),
 * falling back to EVL 3.0 previous_team if `season_history` has not been populated.
 */
export function getPlayerHonors(
  seasonHistory?: PlayerSeasonEntry[] | null,
  previousTeamName?: string | null
): EvlHonorBadge[] {
  if (Array.isArray(seasonHistory) && seasonHistory.length > 0) {
    const badges: EvlHonorBadge[] = [];
    for (const entry of seasonHistory) {
      if (!entry.honor) continue;
      const lower = entry.honor.toLowerCase();
      const tone: "winner" | "runner-up" = lower.includes("winner")
        ? "winner"
        : "runner-up";
      badges.push({
        label: entry.honor,
        shortLabel: entry.honor,
        tone,
        season: entry.season,
      });
    }
    if (badges.length > 0) return badges;
  }

  const fallback = getEvl3Honor(previousTeamName);
  return fallback ? [fallback] : [];
}
