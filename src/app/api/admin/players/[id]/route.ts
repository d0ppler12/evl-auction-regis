import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, players } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { pickPlayerFields, updatePlayerById } from "@/lib/player-db";
import { publishAblyEvent } from "@/lib/ably-server";

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!isAdminAuthenticated()) return unauthorizedResponse();

  try {
    const body = await request.json();
    const updates = pickPlayerFields(body);

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
    }

    const data = await updatePlayerById(params.id, updates);
    const { photo_url, password: _pw, ...lightPlayer } = data;
    await publishAblyEvent("evl_auction_sync", "player_updated", {
      player:
        photo_url && photo_url.startsWith("data:")
          ? lightPlayer
          : { ...lightPlayer, photo_url },
    });
    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!isAdminAuthenticated()) return unauthorizedResponse();

  try {
    await db.delete(players).where(eq(players.id, params.id));
    await publishAblyEvent("evl_auction_sync", "full_sync", {
      reason: "player_deleted",
      playerId: params.id,
    });
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
