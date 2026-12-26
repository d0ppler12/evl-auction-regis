import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, auctionOrder, auctionState, players, teams } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { revalidatePublicData } from "@/lib/public-cache";
import { publishAblyEvent } from "@/lib/ably-server";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const teamId = params.id;
    const body = await request.json();
    const playerId = body.playerId || body.player_id;

    if (!playerId) {
      return NextResponse.json({ error: "Player ID required" }, { status: 400 });
    }

    const [player] = await db
      .select({ team_id: players.team_id, sold_price: players.sold_price })
      .from(players)
      .where(eq(players.id, playerId));

    if (!player) {
      return NextResponse.json({ error: "Player not found" }, { status: 404 });
    }

    if (player.team_id !== teamId) {
      return NextResponse.json({ error: "Player not in this team" }, { status: 400 });
    }

    const [team] = await db.select().from(teams).where(eq(teams.id, teamId));
    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 });
    }

    const refundAmount = player.sold_price || 0;
    const newPurse = (team.purse_remaining || 0) + refundAmount;

    await db
      .update(teams)
      .set({ purse_remaining: newPurse })
      .where(eq(teams.id, teamId));

    await db
      .update(players)
      .set({
        team_id: null,
        sold_price: null,
        auction_status: "unsold",
      })
      .where(eq(players.id, playerId));

    await db
      .update(auctionOrder)
      .set({ is_completed: false })
      .where(eq(auctionOrder.player_id, playerId));

    const [currentState] = await db
      .select()
      .from(auctionState)
      .where(eq(auctionState.id, 1));

    if (currentState?.current_player_id === playerId) {
      await db
        .update(auctionState)
        .set({
          current_player_id: null,
          current_bid: 0,
          current_bid_team_id: null,
          is_active: false,
          updated_at: new Date().toISOString(),
        })
        .where(eq(auctionState.id, 1));
    }

    revalidatePublicData();
    await publishAblyEvent("evl_auction_sync", "full_sync", {
      reason: "player_released",
      playerId,
      teamId,
    });

    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
