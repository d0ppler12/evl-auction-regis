import { NextRequest, NextResponse } from "next/server";
import { eq, or } from "drizzle-orm";
import { db, players } from "@/db";
import { signToken } from "@/lib/auth-utils";
import { LIGHT_PLAYER_PROJECTION } from "@/lib/player-db";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const identifier = String(body.email || body.identifier || "").trim();
    const password = String(body.password || "");

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Email/phone and password are required." },
        { status: 400 }
      );
    }

    const cleanIdentifier = identifier.toLowerCase();
    const matches = await db
      .select({ ...LIGHT_PLAYER_PROJECTION, password: players.password })
      .from(players)
      .where(
        or(
          eq(players.email, cleanIdentifier),
          eq(players.email, identifier),
          eq(players.phone_number, identifier)
        )
      )
      .limit(1);

    const player = matches[0];
    if (!player || player.password !== password) {
      return NextResponse.json(
        { error: "Invalid email/phone or password." },
        { status: 401 }
      );
    }

    if (player.status !== "approved") {
      return NextResponse.json(
        {
          error:
            player.status === "rejected"
              ? "Your registration was not approved."
              : player.status === "waitlisted"
                ? "You are on the waitlist for this season."
                : "Your registration is pending admin approval.",
        },
        { status: 403 }
      );
    }

    const token = signToken({ id: player.id, email: player.email });
    const { password: _password, ...safePlayer } = player;

    const response = NextResponse.json({
      success: true,
      player: safePlayer,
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
    console.error("Player login error:", err);
    return NextResponse.json(
      { error: err?.message || "Login failed." },
      { status: 500 }
    );
  }
}
