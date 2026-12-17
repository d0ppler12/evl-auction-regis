import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db, players } from "@/db";
import { verifyToken } from "@/lib/auth-utils";
import { toPublicLogoUrl, toPublicPhotoUrl } from "@/lib/media-url";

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

    const player = await db.query.players.findFirst({
      where: eq(players.id, playerId),
      with: {
        team: {
          columns: {
            id: true,
            name: true,
            logo_url: true,
            owner_name: true,
          },
        },
      },
    });

    if (!player) {
      return NextResponse.json({ error: "Player not found" }, { status: 404 });
    }

    const { password: _omitted, team, ...safePlayer } = player;
    return NextResponse.json({
      player: {
        ...safePlayer,
        photo_url: toPublicPhotoUrl(safePlayer.id, safePlayer.photo_url),
        teams: team
          ? { ...team, logo_url: toPublicLogoUrl(team.id, team.logo_url) }
          : null,
      },
    });
  } catch (err: any) {
    console.error("Player session error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
