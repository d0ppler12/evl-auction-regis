import { NextResponse } from "next/server";
import { db } from "@/db";
import { toPublicLogoUrl } from "@/lib/media-url";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const data = await db.query.teamStandings.findMany({
      with: {
        team: {
          columns: {
            id: true,
            name: true,
            logo_url: true,
            color_theme: true,
            group_name: true,
          },
        },
      },
    });

    const formatted = data.map((row) => ({
      ...row,
      team: row.team
        ? { ...row.team, logo_url: toPublicLogoUrl(row.team.id, row.team.logo_url) }
        : null,
      group_name: row.team?.group_name || "A",
    }));

    formatted.sort((a, b) => {
      if ((b.points || 0) !== (a.points || 0)) {
        return (b.points || 0) - (a.points || 0);
      }
      const diffA = (a.sets_won || 0) - (a.sets_lost || 0);
      const diffB = (b.sets_won || 0) - (b.sets_lost || 0);
      return diffB - diffA;
    });

    const ranked = formatted.map((row, idx) => ({
      ...row,
      rank: idx + 1,
    }));

    return NextResponse.json(ranked, {
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=120",
      },
    });
  } catch (err: any) {
    console.error("Public standings error:", err);
    return NextResponse.json([], { status: 500 });
  }
}
