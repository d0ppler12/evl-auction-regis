import { and, eq, inArray, or } from "drizzle-orm";
import { auctionState, db, matches, players, teams } from "@/db";

/** Teams in the current season. Past seasons and player history still use every team. */
export const PLAYING_THIS_SEASON = eq(teams.playing_this_season, true);

/** Why a team can't be taken out of this season yet, or null when it can. */
export async function getReasonTeamMustStay(teamId: string): Promise<string | null> {
  const [boughtPlayers, teamMatches, leadingBids] = await Promise.all([
    db.select({ id: players.id }).from(players).where(eq(players.team_id, teamId)).limit(1),
    db
      .select({ id: matches.id })
      .from(matches)
      .where(or(eq(matches.team_a_id, teamId), eq(matches.team_b_id, teamId)))
      .limit(1),
    db
      .select({ id: auctionState.id })
      .from(auctionState)
      .where(eq(auctionState.current_bid_team_id, teamId))
      .limit(1),
  ]);

  if (leadingBids.length > 0) return "This team has the highest bid right now.";
  if (boughtPlayers.length > 0) {
    return "This team has bought players this season. Undo those sales first.";
  }
  if (teamMatches.length > 0) {
    return "This team has fixtures this season. Delete or change them first.";
  }
  return null;
}

/** The name of the first given team that isn't playing this season, if any. */
export async function findTeamNotPlaying(teamIds: string[]): Promise<string | null> {
  const [team] = await db
    .select({ name: teams.name })
    .from(teams)
    .where(and(inArray(teams.id, teamIds), eq(teams.playing_this_season, false)))
    .limit(1);
  return team?.name ?? null;
}
