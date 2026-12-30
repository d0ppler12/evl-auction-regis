import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { db, players } from "@/db";
import { publishAblyEvent } from "@/lib/ably-server";
import { parseDataImage, sqlPublicPhotoExpr } from "@/lib/media-url";
import { revalidatePublicData } from "@/lib/public-cache";
import { isR2Configured, uploadToR2 } from "@/lib/r2";

const MAX_SIZE_PX = 800;
// The browser shrinks photos to well under this before sending them.
const MAX_PHOTO_CHARS = 3_000_000;

/**
 * Replaces a player's photo with the one in the request and answers with its new URL.
 * The caller must first check that the request may change this player.
 */
export async function replacePlayerPhoto(req: NextRequest, playerId: string) {
  try {
    const body = await req.json().catch(() => null);
    const photo = typeof body?.photo === "string" ? body.photo : "";
    if (photo.length > MAX_PHOTO_CHARS) {
      return NextResponse.json({ error: "This photo is too large." }, { status: 413 });
    }

    // Redrawing the photo proves it is a real image and drops hidden data such as its location.
    const parsed = parseDataImage(photo);
    const jpeg =
      parsed &&
      (await sharp(parsed.buffer)
        .rotate()
        .resize(MAX_SIZE_PX, MAX_SIZE_PX, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 82 })
        .toBuffer()
        .catch(() => null));
    if (!jpeg) {
      return NextResponse.json(
        { error: "This photo could not be opened. Please choose a JPG or PNG image." },
        { status: 400 }
      );
    }

    let photoUrl = `data:image/jpeg;base64,${jpeg.toString("base64")}`;
    if (isR2Configured()) {
      try {
        photoUrl = await uploadToR2(
          "player-photos",
          `${playerId}-${Date.now()}.jpg`,
          jpeg,
          "image/jpeg"
        );
      } catch (uploadErr) {
        console.error("R2 upload failed, using base64 fallback:", uploadErr);
      }
    }

    const [updated] = await db
      .update(players)
      .set({ photo_url: photoUrl })
      .where(eq(players.id, playerId))
      .returning({
        id: players.id,
        photo_url: sqlPublicPhotoExpr(players.id, players.photo_url),
      });
    if (!updated) {
      return NextResponse.json({ error: "Player not found" }, { status: 404 });
    }

    revalidatePublicData();
    await publishAblyEvent("evl_auction_sync", "player_updated", { player: updated });
    return NextResponse.json({ photo_url: updated.photo_url });
  } catch (err) {
    console.error("Player photo update error:", err);
    return NextResponse.json(
      { error: "The photo couldn't be saved. Please try again." },
      { status: 500 }
    );
  }
}
