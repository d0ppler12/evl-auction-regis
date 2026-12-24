import { NextResponse } from "next/server";
import { asc, isNotNull } from "drizzle-orm";
import { db, players, teams } from "@/db";
import { sqlPublicPhotoExpr, toPublicLogoUrl } from "@/lib/media-url";
import { cachePublicData } from "@/lib/public-cache";

export const dynamic = "force-dynamic";

const loadTeams = cachePublicData(
  "teams",
  async () => {
    const [teamRows, assignedPlayers] = await Promise.all([
      db.select().from(teams).orderBy(asc(teams.name)),
      db
        .select({
          id: players.id,
          full_name: players.full_name,
          age: players.age,
          wing_building: players.wing_building,
          jersey_name: players.jersey_name,
          jersey_size: players.jersey_size,
          jersey_number: players.jersey_number,
          playing_position: players.playing_position,
          volleyball_experience: players.volleyball_experience,
          previous_tournament_experience: players.previous_tournament_experience,
          photo_url: sqlPublicPhotoExpr(players.id, players.photo_url),
          instagram_id: players.instagram_id,
          base_price: players.base_price,
          status: players.status,
          auction_status: players.auction_status,
          team_id: players.team_id,
          sold_price: players.sold_price,
          gender: players.gender,
          created_at: players.created_at,
        })
        .from(players)
        .where(isNotNull(players.team_id))
        .orderBy(asc(players.full_name)),
    ]);

    const playersByTeam = new Map<string, typeof assignedPlayers>();
    for (const p of assignedPlayers) {
      if (!p.team_id) continue;
      const list = playersByTeam.get(p.team_id);
      if (list) list.push(p);
      else playersByTeam.set(p.team_id, [p]);
    }

    return teamRows.map((t) => ({
      ...t,
      logo_url: toPublicLogoUrl(t.id, t.logo_url),
      players: playersByTeam.get(t.id) ?? [],
    }));
  }
);

export async function GET() {
  try {
    return NextResponse.json(await loadTeams(), {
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
