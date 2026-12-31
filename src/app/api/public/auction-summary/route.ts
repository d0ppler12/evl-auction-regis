import { NextResponse } from "next/server";
import { and, asc, desc, eq, gt, isNotNull } from "drizzle-orm";
import { db, players, teams } from "@/db";
import { sqlPublicPhotoExpr, toPublicLogoUrl } from "@/lib/media-url";
import { cachePublicData } from "@/lib/public-cache";
import { PLAYING_THIS_SEASON } from "@/lib/season-teams";

export const dynamic = "force-dynamic";

const loadAuctionSummary = cachePublicData("auction-summary", async () => {
  const [teamRows, soldPlayers] = await Promise.all([
    db
      .select({
        id: teams.id,
        name: teams.name,
        logo_url: teams.logo_url,
        color_theme: teams.color_theme,
        total_purse: teams.total_purse,
        purse_remaining: teams.purse_remaining,
      })
      .from(teams)
      .where(PLAYING_THIS_SEASON)
      .orderBy(asc(teams.name)),
    db
      .select({
        id: players.id,
        full_name: players.full_name,
        photo_url: sqlPublicPhotoExpr(players.id, players.photo_url),
        team_id: players.team_id,
        sold_price: players.sold_price,
      })
      .from(players)
      .where(
        and(
          eq(players.auction_status, "sold"),
          isNotNull(players.team_id),
          gt(players.sold_price, 0)
        )
      )
      .orderBy(desc(players.sold_price), asc(players.full_name)),
  ]);

  return {
    teams: teamRows.map((t) => ({ ...t, logo_url: toPublicLogoUrl(t.id, t.logo_url) })),
    soldPlayers,
  };
}, { usesMatches: false });

export async function GET() {
  try {
    return NextResponse.json(await loadAuctionSummary(), {
      headers: {
        // Every bid clears the data cache, so during the auction this is what limits
        // Neon to one read per 15 seconds however many people are watching.
        "Cache-Control": "public, max-age=0, s-maxage=15",
      },
    });
  } catch (err) {
    console.error("Auction summary fetch error:", err);
    return NextResponse.json({ error: "Failed to load auction summary" }, { status: 500 });
  }
}
