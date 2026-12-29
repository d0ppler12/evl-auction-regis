import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { revalidatePublicData } from "@/lib/public-cache";
import { publishAblyEvent } from "@/lib/ably-server";
import { approveForSeason } from "@/lib/waitlist";

export async function PATCH(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    // Someone who isn't registered enters the current season, and joins the waitlist if it is full.
    const data = await approveForSeason(params.id);
    if (!data) return NextResponse.json({ error: "Player not found" }, { status: 404 });
    revalidatePublicData();
    await publishAblyEvent("evl_auction_sync", "full_sync", { reason: "player_approved" });
    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export const POST = PATCH;
