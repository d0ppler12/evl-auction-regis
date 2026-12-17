import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, matches } from "@/db";
import { toPublicLogoUrl } from "@/lib/media-url";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const liveMatch = await db.query.matches.findFirst({
      where: eq(matches.status, "live"),
      with: {
        team_a: {
          columns: { id: true, name: true, logo_url: true, color_theme: true },
        },
        team_b: {
          columns: { id: true, name: true, logo_url: true, color_theme: true },
        },
      },
    });

    const formatted = liveMatch
      ? {
          ...liveMatch,
          team_a: liveMatch.team_a
            ? {
                ...liveMatch.team_a,
                logo_url: toPublicLogoUrl(liveMatch.team_a.id, liveMatch.team_a.logo_url),
              }
            : null,
          team_b: liveMatch.team_b
            ? {
                ...liveMatch.team_b,
                logo_url: toPublicLogoUrl(liveMatch.team_b.id, liveMatch.team_b.logo_url),
              }
            : null,
        }
      : null;

    return NextResponse.json(formatted, {
      status: 200,
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=3, stale-while-revalidate=10",
      },
    });
  } catch (err: any) {
    console.error("Live match fetch error:", err);
    return NextResponse.json(null, { status: 200 });
  }
}
