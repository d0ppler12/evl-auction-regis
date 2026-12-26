import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db, matches } from "@/db";
import { toPublicLogoUrl } from "@/lib/media-url";
import { cachePublicData } from "@/lib/public-cache";

export const dynamic = "force-dynamic";

const loadMatches = cachePublicData(
  "matches",
  async () => {
    const data = await db.query.matches.findMany({
      orderBy: [asc(matches.match_date), asc(matches.match_time)],
      columns: {
        id: true,
        team_a_id: true,
        team_b_id: true,
        match_date: true,
        match_time: true,
        venue: true,
        status: true,
        sets_team_a: true,
        sets_team_b: true,
        set_scores: true,
        points_team_a: true,
        points_team_b: true,
        match_type: true,
        bracket_round: true,
      },
      with: {
        team_a: {
          columns: { id: true, name: true, logo_url: true },
        },
        team_b: {
          columns: { id: true, name: true, logo_url: true },
        },
      },
    });

    return data.map((m) => ({
      ...m,
      team_a: m.team_a
        ? { ...m.team_a, logo_url: toPublicLogoUrl(m.team_a.id, m.team_a.logo_url) }
        : null,
      team_b: m.team_b
        ? { ...m.team_b, logo_url: toPublicLogoUrl(m.team_b.id, m.team_b.logo_url) }
        : null,
    }));
  }
);

export async function GET() {
  try {
    return NextResponse.json(await loadMatches(), {
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=120",
      },
    });
  } catch (err: any) {
    console.error("Public matches error:", err);
    return NextResponse.json([], { status: 500 });
  }
}
