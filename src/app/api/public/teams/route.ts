import { NextResponse } from "next/server";
import { asc, eq, isNotNull } from "drizzle-orm";
import { db, leagueSettings, players, teams } from "@/db";
import { sqlPublicPhotoExpr, toPublicLogoUrl } from "@/lib/media-url";
import { cachePublicData } from "@/lib/public-cache";
import { PLAYING_THIS_SEASON } from "@/lib/season-teams";

export const dynamic = "force-dynamic";

const loadTeams = cachePublicData(
  "teams",
  async () => {
    const [settingsRows, teamRows] = await Promise.all([
      db
        .select({ squads_published: leagueSettings.squads_published })
        .from(leagueSettings)
        .where(eq(leagueSettings.id, 1)),
      db
        .select({
          id: teams.id,
          name: teams.name,
          owner_name: teams.owner_name,
          is_playing_owner: teams.is_playing_owner,
          logo_url: teams.logo_url,
          color_theme: teams.color_theme,
        })
        .from(teams)
        .where(PLAYING_THIS_SEASON)
        .orderBy(asc(teams.name)),
    ]);

    // Until the squads are published, leave them out of the response too: hiding them
    // only on the page would still give them away here.
    if (!settingsRows[0]?.squads_published) {
      return teamRows.map(({ is_playing_owner, ...t }) => ({
        ...t,
        logo_url: toPublicLogoUrl(t.id, t.logo_url),
      }));
    }

    const assignedPlayers = await db
      .select({
        id: players.id,
        full_name: players.full_name,
        wing_building: players.wing_building,
        jersey_name: players.jersey_name,
        jersey_size: players.jersey_size,
        jersey_number: players.jersey_number,
        playing_position: players.playing_position,
        volleyball_experience: players.volleyball_experience,
        previous_tournament_experience: players.previous_tournament_experience,
        photo_url: sqlPublicPhotoExpr(players.id, players.photo_url),
        instagram_id: players.instagram_id,
        base_price: players.base_price,
        status: players.status,
        auction_status: players.auction_status,
        team_id: players.team_id,
        sold_price: players.sold_price,
        gender: players.gender,
        created_at: players.created_at,
      })
      .from(players)
      .where(isNotNull(players.team_id))
      .orderBy(asc(players.full_name));

    const playersByTeam = new Map<string, typeof assignedPlayers>();
    for (const p of assignedPlayers) {
      if (!p.team_id) continue;
      const list = playersByTeam.get(p.team_id);
      if (list) list.push(p);
      else playersByTeam.set(p.team_id, [p]);
    }

    return teamRows.map((t) => ({
      ...t,
      logo_url: toPublicLogoUrl(t.id, t.logo_url),
      players: playersByTeam.get(t.id) ?? [],
    }));
  },
  { usesMatches: false }
);

export async function GET() {
  try {
    return NextResponse.json(await loadTeams(), {
      headers: {
        // No stale-while-revalidate, so publishing the squads shows within a minute.
        "Cache-Control": "public, max-age=0, s-maxage=60",
      },
    });
  } catch (err: any) {
    console.error("Public teams fetch error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to load teams" },
      { status: 500 }
    );
  }
}
