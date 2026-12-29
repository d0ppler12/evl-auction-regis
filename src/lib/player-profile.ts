import { eq } from "drizzle-orm";
import { db, players } from "@/db";
import { sqlPublicPhotoExpr, toPublicLogoUrl } from "@/lib/media-url";
import { loadTeamPastMatches } from "@/lib/past-seasons";
import { getWaitlistPosition, WAITLISTED } from "@/lib/waitlist";

/**
 * Fetches a safe player profile payload including current franchise,
 * previous tournament franchise, and previous franchise matches.
 */
export async function getPlayerProfileById(playerId: string) {
  const player = await db.query.players.findFirst({
    where: eq(players.id, playerId),
    columns: {
      photo_url: false,
      password: false,
      age: false,
    },
    extras: {
      public_photo_url: sqlPublicPhotoExpr(players.id, players.photo_url).as(
        "public_photo_url"
      ),
    },
    with: {
      team: {
        columns: {
          id: true,
          name: true,
          logo_url: true,
          owner_name: true,
          color_theme: true,
        },
      },
      previousTeam: {
        columns: {
          id: true,
          name: true,
          logo_url: true,
          owner_name: true,
          color_theme: true,
        },
      },
    },
  });

  if (!player) return null;

  const previousTeamId = player.previous_team_id;
  const previousSeason = player.season_history?.find(
    (entry) => entry.team_id === previousTeamId
  )?.season;
  // Finished seasons live in the archive; the matches table only holds the current one.
  const pastMatches = previousTeamId
    ? await loadTeamPastMatches(previousTeamId, previousSeason)
    : [];
  const previousMatches = pastMatches.map(({ date, time, ...match }) => ({
    ...match,
    match_date: date,
    match_time: time,
    team_a_id: match.team_a?.id ?? null,
    team_b_id: match.team_b?.id ?? null,
  }));

  const { team, previousTeam, public_photo_url, ...safePlayer } = player;
  return {
    ...safePlayer,
    photo_url: public_photo_url,
    teams: team
      ? { ...team, logo_url: toPublicLogoUrl(team.id, team.logo_url) }
      : null,
    previous_team: previousTeam
      ? {
          ...previousTeam,
          logo_url: toPublicLogoUrl(previousTeam.id, previousTeam.logo_url),
        }
      : null,
    previous_matches: previousMatches,
    waitlist_position: player.status === WAITLISTED ? await getWaitlistPosition(player.id) : null,
  };
}
