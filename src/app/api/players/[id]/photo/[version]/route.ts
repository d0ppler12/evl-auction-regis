import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, players } from "@/db";
import { parseDataImage } from "@/lib/media-url";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string; version: string } }
) {
  try {
    const [player] = await db
      .select({ photo_url: players.photo_url })
      .from(players)
      .where(eq(players.id, params.id));

    const photoUrl = player?.photo_url;
    if (!photoUrl || photoUrl === "placeholder") {
      return new NextResponse("Not found", { status: 404 });
    }

    if (photoUrl.startsWith("data:image/")) {
      const parsed = parseDataImage(photoUrl);
      if (!parsed) {
        return new NextResponse("Invalid image data", { status: 400 });
      }
      return new NextResponse(new Uint8Array(parsed.buffer), {
        status: 200,
        headers: {
          "Content-Type": parsed.contentType,
          "Content-Length": String(parsed.buffer.byteLength),
          "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
        },
      });
    }

    return NextResponse.redirect(photoUrl, 307);
  } catch (err) {
    console.error("Player photo serve error:", err);
    return new NextResponse("Server error", { status: 500 });
  }
}
