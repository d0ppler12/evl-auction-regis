import { asc, eq, or } from "drizzle-orm";
import { db, matches, players } from "@/db";
import { sqlPublicPhotoExpr, toPublicLogoUrl } from "@/lib/media-url";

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

  let previousMatches: any[] = [];
  if (player.previous_team_id) {
    const matchRows = await db.query.matches.findMany({
      where: or(
        eq(matches.team_a_id, player.previous_team_id),
        eq(matches.team_b_id, player.previous_team_id)
      ),
      orderBy: [asc(matches.match_date), asc(matches.match_time)],
      with: {
        team_a: {
          columns: { id: true, name: true, logo_url: true, color_theme: true },
        },
        team_b: {
          columns: { id: true, name: true, logo_url: true, color_theme: true },
        },
      },
    });

    previousMatches = matchRows.map((m) => ({
      ...m,
      team_a: m.team_a
        ? { ...m.team_a, logo_url: toPublicLogoUrl(m.team_a.id, m.team_a.logo_url) }
        : null,
      team_b: m.team_b
        ? { ...m.team_b, logo_url: toPublicLogoUrl(m.team_b.id, m.team_b.logo_url) }
        : null,
    }));
  }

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
  };
}
