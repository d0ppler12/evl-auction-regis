import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db, leagueSettings, players } from "@/db";
import { verifyToken } from "@/lib/auth-utils";
import { revalidatePublicData } from "@/lib/public-cache";
import { getPlayerProfileById } from "@/lib/player-profile";

export const dynamic = "force-dynamic";

const ALLOWED_JERSEY_SIZES = new Set([
  "S",
  "M",
  "L",
  "XL",
  "2XL",
  "3XL",
  "4XL",
  "5XL",
]);

export async function POST(req: NextRequest) {
  try {
    const token = cookies().get("player_token")?.value;
    if (!token) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const payload = verifyToken(token);
    const playerId =
      typeof payload === "string" ? payload : payload?.id || payload?.playerId;
    if (!playerId) {
      return NextResponse.json({ error: "Invalid session" }, { status: 401 });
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
        .select({
          id: players.id,
          confirmed_season: players.confirmed_season,
          status: players.status,
          previous_team_id: players.previous_team_id,
          season_history: players.season_history,
        })
        .from(players)
        .where(eq(players.id, playerId)),
    ]);

    const settingsRow = settingsRows[0];
    const activeSeasonLabel = settingsRow?.current_season_label || "EVL 4.0";
    if (settingsRow && settingsRow.registration_open === false) {
      return NextResponse.json(
        { error: `Registrations for ${activeSeasonLabel} are currently closed.` },
        { status: 403 }
      );
    }

    const existingPlayer = playerRows[0];

    if (!existingPlayer) {
      return NextResponse.json({ error: "Player not found" }, { status: 404 });
    }

    const isFirstSeasonConfirm = existingPlayer.confirmed_season !== activeSeasonLabel;
    const playedBefore =
      existingPlayer.previous_team_id !== null ||
      (existingPlayer.season_history?.length ?? 0) > 0;
    // Returning players skip admin review, unless an admin has rejected them.
    // Status only changes on the first confirmation, so repeating it can't undo a rejection.
    const seasonConfirmation = {
      confirmed_season: activeSeasonLabel,
      ...(isFirstSeasonConfirm
        ? {
            status:
              playedBefore && existingPlayer.status !== "rejected" ? "approved" : "pending",
          }
        : {}),
    };
    const body = await req.json();
    const action = body?.action;

    if (action === "confirm") {
      await db
        .update(players)
        .set(seasonConfirmation)
        .where(eq(players.id, playerId));

      revalidatePublicData();
      const profile = await getPlayerProfileById(playerId);
      if (!profile) {
        return NextResponse.json({ error: "Player not found" }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        seasonLabel: activeSeasonLabel,
        player: profile,
      });
    }

    if (action === "update_jersey") {
      const jerseyNameRaw = typeof body?.jersey_name === "string" ? body.jersey_name.trim() : "";
      const jerseySizeRaw = typeof body?.jersey_size === "string" ? body.jersey_size.trim() : "";
      const jerseyNumberRaw = body?.jersey_number;

      if (!jerseyNameRaw) {
        return NextResponse.json(
          { error: "Jersey name is required." },
          { status: 400 }
        );
      }

      if (!jerseySizeRaw || !ALLOWED_JERSEY_SIZES.has(jerseySizeRaw)) {
        return NextResponse.json(
          { error: "Please select a valid jersey size." },
          { status: 400 }
        );
      }

      const parsedNumber = Number(jerseyNumberRaw);
      if (
        jerseyNumberRaw === "" ||
        jerseyNumberRaw === null ||
        jerseyNumberRaw === undefined ||
        Number.isNaN(parsedNumber) ||
        parsedNumber < 0 ||
        parsedNumber > 999
      ) {
        return NextResponse.json(
          { error: "Please enter a valid jersey number (0–999)." },
          { status: 400 }
        );
      }

      await db
        .update(players)
        .set({
          jersey_name: jerseyNameRaw.toUpperCase(),
          jersey_size: jerseySizeRaw,
          jersey_number: Math.trunc(parsedNumber),
          ...seasonConfirmation,
        })
        .where(eq(players.id, playerId));

      revalidatePublicData();
      const profile = await getPlayerProfileById(playerId);
      if (!profile) {
        return NextResponse.json({ error: "Player not found" }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        seasonLabel: activeSeasonLabel,
        player: profile,
      });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err: any) {
    console.error("Participate API error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to update registration." },
      { status: 500 }
    );
  }
}
