import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, matches } from "@/db";
import { toPublicLogoUrl } from "@/lib/media-url";
import { cachePublicData } from "@/lib/public-cache";

export const dynamic = "force-dynamic";
export const revalidate = 0;

async function queryLiveMatch() {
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

  return liveMatch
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
}

const loadLiveMatch = cachePublicData("live", queryLiveMatch);

export async function GET(req: NextRequest) {
  try {
    // `?t=` carries a realtime event's timestamp: read past the cache, but let the
    // CDN share the answer between everyone reacting to the same event.
    const isEventRefresh = req.nextUrl.searchParams.has("t");
    const liveMatch = isEventRefresh ? await queryLiveMatch() : await loadLiveMatch();

    return NextResponse.json(liveMatch, {
      status: 200,
      headers: {
        "Cache-Control": isEventRefresh
          ? "public, max-age=0, s-maxage=30"
          : "public, max-age=0, s-maxage=3, stale-while-revalidate=10",
      },
    });
  } catch (err: any) {
    console.error("Live match fetch error:", err);
    return NextResponse.json(null, { status: 500 });
  }
}
