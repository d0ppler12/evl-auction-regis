import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db, leagueSettings, players } from "@/db";
import { signToken } from "@/lib/auth-utils";
import { getPlayerProfileById } from "@/lib/player-profile";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawEmail = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const [settingsRows, playerRows] = await Promise.all([
      db
        .select({
          current_season_label: leagueSettings.current_season_label,
          registration_open: leagueSettings.registration_open,
        })
        .from(leagueSettings)
        .where(eq(leagueSettings.id, 1)),
      db
        .select({ id: players.id, email: players.email })
        .from(players)
        .where(sql`lower(trim(${players.email})) = ${rawEmail}`)
        .limit(1),
    ]);

    const settingsRow = settingsRows[0];
    const seasonLabel = settingsRow?.current_season_label || "EVL 4.0";
    const registrationOpen = settingsRow?.registration_open ?? true;
    const match = playerRows[0];

    if (!match) {
      return NextResponse.json({
        exists: false,
        email: rawEmail,
        seasonLabel,
        registrationOpen,
      });
    }

    const profile = await getPlayerProfileById(match.id);
    if (!profile) {
      return NextResponse.json({
        exists: false,
        email: rawEmail,
        seasonLabel,
        registrationOpen,
      });
    }

    const token = signToken({
      id: match.id,
      email: match.email || rawEmail,
      role: "player",
    });

    const response = NextResponse.json({
      exists: true,
      email: match.email || rawEmail,
      seasonLabel,
      registrationOpen,
      player: profile,
    });

    response.cookies.set("player_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch (err: any) {
    console.error("Email login API error:", err);
    return NextResponse.json(
      { error: "Unable to verify email right now. Please try again." },
      { status: 500 }
    );
  }
}
