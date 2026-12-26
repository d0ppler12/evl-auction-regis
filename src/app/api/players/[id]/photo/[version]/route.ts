import { NextRequest, NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { eq, sql } from "drizzle-orm";
import sharp from "sharp";
import { db, players } from "@/db";
import { parseDataImage, sqlPublicPhotoExpr } from "@/lib/media-url";

export const dynamic = "force-dynamic";

const THUMB_SIZE_PX = 240;

type Photo = { contentType: string; base64: string } | { redirectTo: string };

class PhotoNotFoundError extends Error {}

/** The address has an old or made-up version. Thrown, so the answer is never cached. */
class PhotoMovedError extends Error {
  constructor(readonly currentUrl: string) {
    super("Photo version is out of date");
  }
}

async function makeThumbnail(original: Buffer) {
  const resized = await sharp(original)
    .rotate()
    .resize(THUMB_SIZE_PX, THUMB_SIZE_PX, { fit: "outside", withoutEnlargement: true })
    .webp({ quality: 78 })
    .toBuffer();
  return { contentType: "image/webp", base64: resized.toString("base64") };
}

/**
 * The version is a hash of the photo, so an entry never goes stale. Keeping it in the data
 * cache means each photo leaves Neon once, not once per deployment. Neon checks the version
 * itself, so a wrong one never transfers the photo.
 */
const loadPhoto = unstable_cache(
  async (id: string, version: string, isThumb: boolean): Promise<Photo> => {
    const [player] = await db
      .select({
        photo_url: sql<string | null>`CASE
          WHEN ${players.photo_url} LIKE 'data:image/%'
            AND substr(md5(${players.photo_url}), 1, 10) <> ${version} THEN NULL
          ELSE ${players.photo_url}
        END`,
        current_url: sqlPublicPhotoExpr(players.id, players.photo_url),
      })
      .from(players)
      .where(eq(players.id, id));

    const photoUrl = player?.photo_url;
    if (player && photoUrl === null && player.current_url) {
      throw new PhotoMovedError(player.current_url);
    }
    if (!photoUrl || photoUrl === "placeholder") throw new PhotoNotFoundError();
    if (!photoUrl.startsWith("data:image/")) return { redirectTo: photoUrl };

    const parsed = parseDataImage(photoUrl);
    if (!parsed) throw new Error("Invalid image data");

    if (isThumb) {
      try {
        return await makeThumbnail(parsed.buffer);
      } catch (err) {
        console.error("Thumbnail failed, serving the original:", err);
      }
    }
    return { contentType: parsed.contentType, base64: parsed.buffer.toString("base64") };
  },
  ["player-photo"],
  { revalidate: false }
);

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string; version: string } }
) {
  const isThumb = req.nextUrl.searchParams.has("thumb");
  try {
    const photo = await loadPhoto(params.id, params.version, isThumb);

    if ("redirectTo" in photo) {
      return NextResponse.redirect(photo.redirectTo, 307);
    }

    const body = Buffer.from(photo.base64, "base64");
    return new NextResponse(new Uint8Array(body), {
      status: 200,
      headers: {
        "Content-Type": photo.contentType,
        "Content-Length": String(body.byteLength),
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
      },
    });
  } catch (err) {
    if (err instanceof PhotoNotFoundError) {
      return new NextResponse("Not found", { status: 404 });
    }
    if (err instanceof PhotoMovedError) {
      const url = new URL(err.currentUrl + (isThumb ? "?thumb" : ""), req.url);
      return NextResponse.redirect(url, 307);
    }
    console.error("Player photo serve error:", err);
    return new NextResponse("Server error", { status: 500 });
  }
}
