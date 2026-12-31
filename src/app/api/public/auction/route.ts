import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db, auctionState, leagueSettings, players, teams } from "@/db";
import { DEFAULT_SQUAD_SIZE } from "@/lib/max-bid";
import { sqlPublicPhotoExpr, toPublicLogoUrl } from "@/lib/media-url";
import { IN_THIS_AUCTION } from "@/lib/player-db";
import { cachePublicData } from "@/lib/public-cache";
import { PLAYING_THIS_SEASON } from "@/lib/season-teams";

export const dynamic = "force-dynamic";

async function queryAuction() {
  const [teamRows, playerRows, stateRows, settingsRows] = await Promise.all([
    db
      .select({
        id: teams.id,
        name: teams.name,
        logo_url: teams.logo_url,
        color_theme: teams.color_theme,
        purse_remaining: teams.purse_remaining,
        total_purse: teams.total_purse,
        owner_name: teams.owner_name,
        group_name: teams.group_name,
      })
      .from(teams)
      .where(PLAYING_THIS_SEASON)
      .orderBy(asc(teams.name)),
    db
      .select({
        id: players.id,
        full_name: players.full_name,
        photo_url: sqlPublicPhotoExpr(players.id, players.photo_url),
        auction_status: players.auction_status,
        base_price: players.base_price,
        team_id: players.team_id,
        sold_price: players.sold_price,
        jersey_number: players.jersey_number,
        jersey_name: players.jersey_name,
        wing_building: players.wing_building,
        volleyball_experience: players.volleyball_experience,
        previous_tournament_experience: players.previous_tournament_experience,
        playing_position: players.playing_position,
        instagram_id: players.instagram_id,
        status: players.status,
      })
      .from(players)
      .where(IN_THIS_AUCTION),
    db.select().from(auctionState).where(eq(auctionState.id, 1)),
    db
      .select({ squad_size: leagueSettings.squad_size })
      .from(leagueSettings)
      .where(eq(leagueSettings.id, 1)),
  ]);

  const mappedTeams = teamRows.map((t) => ({
    ...t,
    logo_url: toPublicLogoUrl(t.id, t.logo_url),
  }));

  return {
    teams: mappedTeams,
    players: playerRows,
    auctionState: stateRows[0] ?? null,
    squadSize: settingsRows[0]?.squad_size ?? DEFAULT_SQUAD_SIZE,
  };
}

// Every bid and admin edit clears this, so between them opening the page never needs Neon.
const loadAuction = cachePublicData("auction", queryAuction, { usesMatches: false });

export async function GET(req: NextRequest) {
  try {
    // `?t=` carries a realtime event's timestamp, so the CDN can answer everyone
    // reacting to the same event with one database read.
    const isEventRefresh = req.nextUrl.searchParams.has("t");

    return NextResponse.json(
      isEventRefresh ? await queryAuction() : await loadAuction(),
      {
        headers: {
          "Cache-Control": isEventRefresh
            ? "public, max-age=0, s-maxage=30"
            : "public, max-age=0, s-maxage=2, stale-while-revalidate=10",
        },
      }
    );
  } catch (err: any) {
    console.error("Public auction fetch error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to load auction state" },
      { status: 500 }
    );
  }
}
