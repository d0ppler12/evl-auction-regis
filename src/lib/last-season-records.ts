import { eq } from "drizzle-orm";
import { db, seasonArchives } from "@/db";
import { getSeasonRecord } from "@/lib/head-to-head";
import { loadPastSeason, loadPastSeasonNames, type PastSeason } from "@/lib/past-seasons";
import { cachePastSeasons } from "@/lib/public-cache";

export type LastSeasonTeam = {
  name: string;
  logo_url: string | null;
  finish: string;
  won: number;
  lost: number;
};

export type LastSeasonRecords = {
  season: string;
  teams: Record<string, LastSeasonTeam>;
  players: Record<string, { team_id: string; sold_price: number | null }>;
};

/** The parts of a `rosters_snapshot` entry used here. */
type RosterEntry = {
  player_id: string;
  team_id: string;
  team_name: string;
  team_logo_url: string | null;
  sold_price: number | null;
};

const loadRoster = cachePastSeasons("past-season-roster", async (name: string) => {
  const [row] = await db
    .select({ roster: seasonArchives.rosters_snapshot })
    .from(seasonArchives)
    .where(eq(seasonArchives.season_name, name));
  // Leave out names and other details the page doesn't need.
  return ((row?.roster ?? []) as RosterEntry[]).map(
    ({ player_id, team_id, team_name, team_logo_url, sold_price }) => ({
      player_id,
      team_id,
      team_name,
      team_logo_url,
      sold_price,
    })
  );
});

function getFinish(season: PastSeason, teamId: string) {
  if (season.winner.id === teamId) return "Champions";
  if (season.runnerUp.id === teamId) return "Runners-up";
  const reached = (round: string) =>
    season.sections.some((section) =>
      section.matches.some(
        (match) =>
          match.bracket_round === round &&
          (match.team_a?.id === teamId || match.team_b?.id === teamId)
      )
    );
  if (reached("semi_final")) return "Semi final";
  if (reached("quarter_final")) return "Quarter final";
  return "League stage";
}

/**
 * Who every player played for in the newest archived season, and how that team did.
 * Built only from archived data, which stays cached for a day.
 */
export async function loadLastSeasonRecords(): Promise<LastSeasonRecords | null> {
  const [name] = await loadPastSeasonNames();
  if (!name) return null;
  const [season, roster] = await Promise.all([loadPastSeason(name), loadRoster(name)]);
  // Without a roster we can't say who did or didn't play.
  if (!season || roster.length === 0) return null;

  const matches = season.sections.flatMap((section) => section.matches);
  const records: LastSeasonRecords = { season: season.name, teams: {}, players: {} };
  for (const { player_id, team_id, team_name, team_logo_url, sold_price } of roster) {
    records.players[player_id] = { team_id, sold_price };
    records.teams[team_id] ??= {
      name: team_name,
      logo_url: team_logo_url,
      finish: getFinish(season, team_id),
      ...getSeasonRecord(matches, team_id),
    };
  }
  return records;
}
