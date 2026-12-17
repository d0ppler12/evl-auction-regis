import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, teams } from "@/db";
import { parseDataImage } from "@/lib/media-url";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string; version: string } }
) {
  try {
    const [team] = await db
      .select({ logo_url: teams.logo_url })
      .from(teams)
      .where(eq(teams.id, params.id));

    const logoUrl = team?.logo_url;
    if (!logoUrl) {
      return new NextResponse("Not found", { status: 404 });
    }

    if (logoUrl.startsWith("data:image/")) {
      const parsed = parseDataImage(logoUrl);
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

    return NextResponse.redirect(logoUrl, 307);
  } catch (err) {
    console.error("Team logo serve error:", err);
    return new NextResponse("Server error", { status: 500 });
  }
}
