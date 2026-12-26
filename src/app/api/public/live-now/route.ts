import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, auctionState, matches, players, teams } from "@/db";
import { isAuctionLive } from "@/lib/auction-window";
import type { LiveNow } from "@/lib/live-now";
import { toPublicLogoUrl } from "@/lib/media-url";
import { cachePublicData } from "@/lib/public-cache";

export const dynamic = "force-dynamic";

/** Only what the live bar shows: every open page asks for this, so keep it small. */
async function queryLiveNow() {
  const teamColumns = { columns: { id: true, name: true, logo_url: true } } as const;

  const [liveMatch, auctionRows] = await db.batch([
    db.query.matches.findFirst({
      where: eq(matches.status, "live"),
      orderBy: [desc(matches.updated_at)],
      columns: {
        id: true,
        current_set: true,
        points_team_a: true,
        points_team_b: true,
        sets_team_a: true,
        sets_team_b: true,
      },
      with: { team_a: teamColumns, team_b: teamColumns },
    }),
    db
      .select({
        updated_at: auctionState.updated_at,
        is_active: auctionState.is_active,
        bid: auctionState.current_bid,
        player_id: auctionState.current_player_id,
        player_name: players.full_name,
        player_status: players.auction_status,
        team_name: teams.name,
      })
      .from(auctionState)
      .leftJoin(players, eq(players.id, auctionState.current_player_id))
      .leftJoin(teams, eq(teams.id, auctionState.current_bid_team_id))
      .where(eq(auctionState.id, 1)),
  ]);

  const withPublicLogo = (team: { id: string; name: string; logo_url: string | null }) => ({
    ...team,
    logo_url: toPublicLogoUrl(team.id, team.logo_url),
  });

  return {
    match: liveMatch
      ? {
          ...liveMatch,
          team_a: withPublicLogo(liveMatch.team_a),
          team_b: withPublicLogo(liveMatch.team_b),
        }
      : null,
    auction: auctionRows[0] ?? null,
  };
}

// Every score, bid and sale clears this, so between them the answer never needs Neon.
const loadLiveNow = cachePublicData("live-now", queryLiveNow);

export async function GET() {
  try {
    const { match, auction } = await loadLiveNow();
    const body: LiveNow = {
      match,
      auction: isAuctionLive(auction?.updated_at) ? auction : null,
    };
    const isLive = Boolean(body.match || body.auction);

    return NextResponse.json(body, {
      headers: {
        "Cache-Control": `public, max-age=0, s-maxage=${isLive ? 5 : 15}`,
      },
    });
  } catch (err: any) {
    console.error("Live now fetch error:", err);
    return NextResponse.json({ error: "Failed to load live updates" }, { status: 500 });
  }
}
