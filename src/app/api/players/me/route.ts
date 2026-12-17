import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { asc, eq, or } from "drizzle-orm";
import { db, matches, players } from "@/db";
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
            color_theme: true,
          },
        },
        previousTeam: {
          columns: {
            id: true,
            name: true,
            logo_url: true,
            owner_name: true,
            color_theme: true,
          },
        },
      },
    });

    if (!player) {
      return NextResponse.json({ error: "Player not found" }, { status: 404 });
    }

    let previousMatches: any[] = [];
    if (player.previous_team_id) {
      const matchRows = await db.query.matches.findMany({
        where: or(
          eq(matches.team_a_id, player.previous_team_id),
          eq(matches.team_b_id, player.previous_team_id)
        ),
        orderBy: [asc(matches.match_date), asc(matches.match_time)],
        with: {
          team_a: {
            columns: { id: true, name: true, logo_url: true, color_theme: true },
          },
          team_b: {
            columns: { id: true, name: true, logo_url: true, color_theme: true },
          },
        },
      });

      previousMatches = matchRows.map((m) => ({
        ...m,
        team_a: m.team_a
          ? { ...m.team_a, logo_url: toPublicLogoUrl(m.team_a.id, m.team_a.logo_url) }
          : null,
        team_b: m.team_b
          ? { ...m.team_b, logo_url: toPublicLogoUrl(m.team_b.id, m.team_b.logo_url) }
          : null,
      }));
    }

    const { password: _omitted, team, previousTeam, ...safePlayer } = player;
    return NextResponse.json({
      player: {
        ...safePlayer,
        photo_url: toPublicPhotoUrl(safePlayer.id, safePlayer.photo_url),
        teams: team
          ? { ...team, logo_url: toPublicLogoUrl(team.id, team.logo_url) }
          : null,
        previous_team: previousTeam
          ? {
              ...previousTeam,
              logo_url: toPublicLogoUrl(previousTeam.id, previousTeam.logo_url),
            }
          : null,
        previous_matches: previousMatches,
      },
    });
  } catch (err: any) {
    console.error("Player session error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
