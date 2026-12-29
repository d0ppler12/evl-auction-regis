import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, leagueSettings } from "@/db";
import { cachePublicData } from "@/lib/public-cache";
import { REGISTRATION_FULL } from "@/lib/waitlist";

export const dynamic = "force-dynamic";

const loadSettings = cachePublicData(
  "settings",
  async () => {
    const [row] = await db
      .select({
        id: leagueSettings.id,
        current_season_label: leagueSettings.current_season_label,
        registration_open: leagueSettings.registration_open,
        registration_full: REGISTRATION_FULL,
        squads_published: leagueSettings.squads_published,
        auction_title: leagueSettings.auction_title,
        updated_at: leagueSettings.updated_at,
      })
      .from(leagueSettings)
      .where(eq(leagueSettings.id, 1));

    return row ?? {
      id: 1,
      current_season_label: "EVL 4.0",
      registration_open: true,
      registration_full: false,
      squads_published: false,
      auction_title: "EVL 4.0 MEGA AUCTION",
    };
  },
  { usesMatches: false }
);

export async function GET() {
  try {
    return NextResponse.json(await loadSettings(), {
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
      },
    });
  } catch (err: any) {
    console.error("Public settings fetch error:", err);
    return NextResponse.json(
      {
        id: 1,
        current_season_label: "EVL 4.0",
        registration_open: true,
        registration_full: false,
        squads_published: false,
        auction_title: "EVL 4.0 MEGA AUCTION",
      },
      { status: 200 }
    );
  }
}
