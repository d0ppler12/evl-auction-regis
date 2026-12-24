import { NextRequest, NextResponse } from "next/server";
import { eq, or, sql } from "drizzle-orm";
import { db, leagueSettings, players } from "@/db";
import { isR2Configured, uploadToR2 } from "@/lib/r2";
import { toPublicPhotoUrl } from "@/lib/media-url";
import { normalizePhone } from "@/lib/phone";

export async function POST(req: NextRequest) {
  try {
    const [settingsRow] = await db
      .select({
        registration_open: leagueSettings.registration_open,
        current_season_label: leagueSettings.current_season_label,
      })
      .from(leagueSettings)
      .where(eq(leagueSettings.id, 1));
    if (settingsRow && settingsRow.registration_open === false) {
      return NextResponse.json(
        { error: "Registrations are currently closed for this season." },
        { status: 403 }
      );
    }

    const activeSeasonLabel = settingsRow?.current_season_label || "EVL 4.0";

    const body = await req.json();
    const {
      full_name,
      age,
      phone_number,
      wing_building,
      jersey_name,
      jersey_size,
      jersey_number,
      utr_number,
      playing_position,
      volleyball_experience,
      previous_tournament_experience,
      photo,
      instagram_id,
      email,
      password,
      gender,
    } = body;

    if (!full_name || !email || !phone_number || !password) {
      return NextResponse.json(
        { error: "Full name, email, phone number, and password are required." },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(String(email).trim())) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    const cleanPhone = normalizePhone(phone_number);
    if (cleanPhone.length !== 10) {
      return NextResponse.json(
        { error: "Please provide a valid 10-digit phone number." },
        { status: 400 }
      );
    }

    const cleanEmail = String(email).trim().toLowerCase();

    const existing = await db
      .select({ id: players.id, email: players.email, phone_number: players.phone_number })
      .from(players)
      // Older records can hold capital letters in emails and prefixes in phone numbers.
      .where(
        or(
          sql`lower(trim(${players.email})) = ${cleanEmail}`,
          sql`right(regexp_replace(${players.phone_number}, '[^0-9]', '', 'g'), 10) = ${cleanPhone}`
        )
      );

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "This email or phone number is already registered. Go back to Login and enter your registered email to continue." },
        { status: 400 }
      );
    }

    let photoUrl: string | null = null;
    if (typeof photo === "string" && photo.trim().length > 0) {
      if (photo.startsWith("data:image/")) {
        const match = photo.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
        if (match && isR2Configured()) {
          try {
            const contentType = match[1];
            const ext = contentType.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
            const buffer = Buffer.from(match[2], "base64");
            const safeName = cleanPhone || `${Date.now()}`;
            photoUrl = await uploadToR2(
              "player-photos",
              `${safeName}-${Date.now()}.${ext}`,
              buffer,
              contentType
            );
          } catch (uploadErr) {
            console.error("R2 upload failed, using base64 fallback:", uploadErr);
            photoUrl = photo;
          }
        } else {
          photoUrl = photo;
        }
      } else {
        photoUrl = photo;
      }
    }

    if (!photoUrl) {
      return NextResponse.json(
        { error: "Player photo is required." },
        { status: 400 }
      );
    }

    const parsedAge = age !== undefined && age !== "" && age !== null ? Number(age) : null;
    const parsedJersey =
      jersey_number !== undefined && jersey_number !== "" && jersey_number !== null
        ? Number(jersey_number)
        : null;

    const [inserted] = await db
      .insert(players)
      .values({
        full_name: String(full_name).trim(),
        age: parsedAge !== null && !Number.isNaN(parsedAge) ? parsedAge : null,
        phone_number: cleanPhone,
        wing_building: wing_building ? String(wing_building).trim() : null,
        jersey_name: jersey_name ? String(jersey_name).trim() : null,
        jersey_size: jersey_size ? String(jersey_size).trim() : null,
        jersey_number: parsedJersey !== null && !Number.isNaN(parsedJersey) ? parsedJersey : null,
        utr_number: utr_number ? String(utr_number).trim() : "CASH",
        playing_position: playing_position || null,
        volleyball_experience: volleyball_experience || null,
        previous_tournament_experience: previous_tournament_experience || null,
        photo_url: photoUrl,
        instagram_id: instagram_id ? String(instagram_id).trim() : null,
        status: "pending",
        auction_status: "unsold",
        confirmed_season: activeSeasonLabel,
        email: cleanEmail,
        password: String(password),
        gender: gender || null,
      })
      .returning();

    const { password: _omitted, ...safePlayer } = inserted;
    return NextResponse.json(
      {
        message: "Registration successful!",
        player: {
          ...safePlayer,
          photo_url: toPublicPhotoUrl(safePlayer.id, safePlayer.photo_url),
        },
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("Registration API error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to register player." },
      { status: 500 }
    );
  }
}
