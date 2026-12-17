import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db, teams } from "@/db";
import { toPublicLogoUrl, toPublicPhotoUrl } from "@/lib/media-url";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await db.query.teams.findMany({
      orderBy: [asc(teams.name)],
      with: {
        players: {
          columns: {
            id: true,
            full_name: true,
            age: true,
            wing_building: true,
            jersey_name: true,
            jersey_size: true,
            jersey_number: true,
            playing_position: true,
            volleyball_experience: true,
            previous_tournament_experience: true,
            photo_url: true,
            instagram_id: true,
            base_price: true,
            status: true,
            auction_status: true,
            team_id: true,
            sold_price: true,
            gender: true,
            created_at: true,
          },
        },
      },
    });

    const mapped = data.map((t) => ({
      ...t,
      logo_url: toPublicLogoUrl(t.id, t.logo_url),
      players: (t.players || []).map((p) => ({
        ...p,
        photo_url: toPublicPhotoUrl(p.id, p.photo_url),
      })),
    }));

    return NextResponse.json(mapped, {
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
      },
    });
  } catch (err: any) {
    console.error("Public teams fetch error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to load teams" },
      { status: 500 }
    );
  }
}
