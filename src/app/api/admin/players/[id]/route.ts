import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, players } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { pickPlayerFields, updatePlayerById } from "@/lib/player-db";
import { revalidatePublicData } from "@/lib/public-cache";
import { publishAblyEvent } from "@/lib/ably-server";
import { fillPlaces, lockPlaces } from "@/lib/waitlist";

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const body = await request.json();
    const updates = pickPlayerFields(body);

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
    }

    const data = await updatePlayerById(params.id, updates);
    revalidatePublicData();
    await publishAblyEvent("evl_auction_sync", "player_updated", {
      // Public channel: send only what the auction pages show, never contact details.
      player: {
        id: data.id,
        full_name: data.full_name,
        photo_url: data.photo_url,
        auction_status: data.auction_status,
        base_price: data.base_price,
        team_id: data.team_id,
        sold_price: data.sold_price,
        jersey_number: data.jersey_number,
        jersey_name: data.jersey_name,
        wing_building: data.wing_building,
        volleyball_experience: data.volleyball_experience,
        previous_tournament_experience: data.previous_tournament_experience,
        playing_position: data.playing_position,
        instagram_id: data.instagram_id,
        status: data.status,
      },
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
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    await db.batch([
      lockPlaces(),
      db.delete(players).where(eq(players.id, params.id)),
      fillPlaces(),
    ]);
    revalidatePublicData();
    await publishAblyEvent("evl_auction_sync", "full_sync", {
      reason: "player_deleted",
      playerId: params.id,
    });
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
