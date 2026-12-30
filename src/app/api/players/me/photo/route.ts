import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/auth-utils";
import { replacePlayerPhoto } from "@/lib/player-photo";

export const dynamic = "force-dynamic";

/** Lets a logged-in player replace their own photo, at any time in the season. */
export async function PUT(req: NextRequest) {
  const token = cookies().get("player_token")?.value;
  const payload = token ? verifyToken(token) : null;
  const playerId = typeof payload === "string" ? payload : payload?.id || payload?.playerId;
  if (!playerId) {
    return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  }
  return replacePlayerPhoto(req, playerId);
}
