import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/auth-utils";
import { getPlayerProfileById } from "@/lib/player-profile";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get("player_token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const payload = verifyToken(token);
    const playerId =
      typeof payload === "string" ? payload : payload?.id || payload?.playerId;
    if (!playerId) {
      return NextResponse.json({ error: "Invalid session" }, { status: 401 });
    }

    const profile = await getPlayerProfileById(playerId);
    if (!profile) {
      return NextResponse.json({ error: "Player not found" }, { status: 404 });
    }

    return NextResponse.json({ player: profile });
  } catch (err: any) {
    console.error("Me API Error:", err);
    return NextResponse.json({ error: "Failed to load profile" }, { status: 500 });
  }
}
