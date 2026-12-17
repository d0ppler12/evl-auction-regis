import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, leagueSettings } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [row] = await db
      .select()
      .from(leagueSettings)
      .where(eq(leagueSettings.id, 1));

    const settings = row ?? {
      id: 1,
      current_season_label: "EVL 4.0",
      registration_open: true,
      auction_title: "EVL 4.0 MEGA AUCTION",
    };

    return NextResponse.json(settings, {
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
        auction_title: "EVL 4.0 MEGA AUCTION",
      },
      { status: 200 }
    );
  }
}
