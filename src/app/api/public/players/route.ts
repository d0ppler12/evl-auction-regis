import { NextResponse } from "next/server";
import { and, asc, eq, isNotNull } from "drizzle-orm";
import { db, auctionState, matches, players, teams } from "@/db";
import { toPublicLogoUrl, sqlPublicPhotoExpr } from "@/lib/media-url";
import { cachePublicData } from "@/lib/public-cache";

export const dynamic = "force-dynamic";

const loadPlayersPage = cachePublicData(
  "players",
  async () => {
    const [playerRows, teamRows, auctionRows, completedMatches] =
      await Promise.all([
        db.query.players.findMany({
          // A non-null confirmed_season means the player is taking part this season.
          where: and(
            eq(players.status, "approved"),
            isNotNull(players.confirmed_season)
          ),
          orderBy: [asc(players.full_name)],
          columns: {
            id: true,
            full_name: true,
            age: true,
            wing_building: true,
            jersey_name: true,
            jersey_size: true,
            jersey_number: true,
            playing_position: true,
            volleyball_experience: true,
            previous_tournament_experience: true,
            instagram_id: true,
            base_price: true,
            status: true,
            auction_status: true,
            team_id: true,
            sold_price: true,
            previous_team_id: true,
            previous_sold_price: true,
            season_history: true,
            gender: true,
            created_at: true,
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
              },
            },
            previousTeam: {
              columns: {
                id: true,
                name: true,
                logo_url: true,
              },
            },
          },
        }),
        db
          .select({ id: teams.id, name: teams.name })
          .from(teams)
          .orderBy(asc(teams.name)),
        db
          .select({
            current_player_id: auctionState.current_player_id,
            current_bid: auctionState.current_bid,
          })
          .from(auctionState)
          .where(eq(auctionState.id, 1)),
        db
          .select({
            team_a_id: matches.team_a_id,
            team_b_id: matches.team_b_id,
          })
          .from(matches)
          .where(eq(matches.status, "completed")),
      ]);

    const mappedPlayers = playerRows.map(
      ({ team, previousTeam, public_photo_url, ...rest }) => ({
        ...rest,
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
      })
    );

    const teamMatchCounts: Record<string, number> = {};
    for (const m of completedMatches) {
      if (m.team_a_id)
        teamMatchCounts[m.team_a_id] = (teamMatchCounts[m.team_a_id] || 0) + 1;
      if (m.team_b_id)
        teamMatchCounts[m.team_b_id] = (teamMatchCounts[m.team_b_id] || 0) + 1;
    }

    return {
      players: mappedPlayers,
      teams: teamRows,
      auctionState: auctionRows[0] ?? null,
      teamMatchCounts,
    };
  }
);

export async function GET() {
  try {
    return NextResponse.json(
      await loadPlayersPage(),
      {
        headers: {
          // Short and without stale-while-revalidate, so a new registration shows on the next visit.
          // Neon is still protected by the data cache above.
          "Cache-Control": "public, max-age=0, s-maxage=10",
        },
      }
    );
  } catch (err: any) {
    console.error("Public players fetch error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to load players" },
      { status: 500 }
    );
  }
}
