import { NextRequest, NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db, auctionState, bids, players, teams } from "@/db";
import { isAuctionLive } from "@/lib/auction-window";
import { sqlPublicPhotoExpr } from "@/lib/media-url";
import { cachePublicData } from "@/lib/public-cache";
import { PLAYING_THIS_SEASON } from "@/lib/season-teams";

export const dynamic = "force-dynamic";

/** Just what changes during bidding: kept small because open pages ask for it every few seconds. */
async function queryLiveAuction() {
  const [stateRows, teamRows, lastBidRows] = await db.batch([
    db
      .select({
        auctionState,
        currentPlayer: {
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
        },
      })
      .from(auctionState)
      .leftJoin(players, eq(players.id, auctionState.current_player_id))
      .where(eq(auctionState.id, 1)),
    db
      .select({ id: teams.id, purse_remaining: teams.purse_remaining })
      .from(teams)
      .where(PLAYING_THIS_SEASON)
      .orderBy(asc(teams.name)),
    // The control room clears the block a second after a sale, so pages need this
    // to learn how the player they were showing ended up.
    db
      .select({
        id: players.id,
        auction_status: players.auction_status,
        team_id: players.team_id,
        sold_price: players.sold_price,
      })
      .from(bids)
      .innerJoin(players, eq(players.id, bids.player_id))
      .orderBy(desc(bids.created_at))
      .limit(1),
  ]);

  return {
    auctionState: stateRows[0]?.auctionState ?? null,
    currentPlayer: stateRows[0]?.currentPlayer ?? null,
    teams: teamRows,
    lastBidPlayer: lastBidRows[0] ?? null,
  };
}

const loadIdleAuction = cachePublicData("auction-live", queryLiveAuction, {
  usesMatches: false,
});

export async function GET(req: NextRequest) {
  try {
    // `?live=1` comes from pages that already know bidding is under way: read past the
    // data cache, and let the CDN share each answer for a second between all viewers.
    const isLiveRequest = req.nextUrl.searchParams.has("live");
    const data = isLiveRequest ? await queryLiveAuction() : await loadIdleAuction();

    return NextResponse.json(
      {
        ...data,
        live: isAuctionLive(data.auctionState?.updated_at),
        realtime: Boolean(process.env.ABLY_API_KEY),
      },
      {
        headers: {
          "Cache-Control": `public, max-age=0, s-maxage=${isLiveRequest ? 1 : 5}`,
        },
      }
    );
  } catch (err: any) {
    console.error("Live auction fetch error:", err);
    return NextResponse.json({ error: "Failed to load live auction" }, { status: 500 });
  }
}
