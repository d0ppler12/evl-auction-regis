import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull, notInArray, or } from "drizzle-orm";
import { db, players } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { LIGHT_PLAYER_PROJECTION } from "@/lib/player-db";
import { revalidatePublicData } from "@/lib/public-cache";
import { publishAblyEvent } from "@/lib/ably-server";

/** Takes back a player's entry for this season. Their account and past seasons stay as they are. */
export async function POST(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    // Same values a season rollover leaves, so the player simply reads as not registered.
    // Checked inside the update, so a sale made at the same moment can't be lost.
    const [removed] = await db
      .update(players)
      .set({ confirmed_season: null, status: "pending" })
      .where(
        and(
          eq(players.id, params.id),
          isNull(players.team_id),
          or(
            isNull(players.auction_status),
            notInArray(players.auction_status, ["sold", "in_auction"])
          )
        )
      )
      .returning(LIGHT_PLAYER_PROJECTION);

    if (!removed) {
      const [player] = await db
        .select({ auction_status: players.auction_status })
        .from(players)
        .where(eq(players.id, params.id));
      if (!player) {
        return NextResponse.json({ error: "Player not found" }, { status: 404 });
      }
      return NextResponse.json(
        {
          error:
            player.auction_status === "in_auction"
              ? "This player is live in the auction right now. Take them off the block first."
              : "This player is already in a team. Undo the sale first, then remove them.",
        },
        { status: 409 }
      );
    }

    revalidatePublicData();
    await publishAblyEvent("evl_auction_sync", "full_sync", { reason: "player_removed_from_season" });
    return NextResponse.json(removed);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
