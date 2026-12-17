import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db, matches, players, teams, teamStandings } from "@/db";
import { toPublicLogoUrl, toPublicPhotoUrl } from "@/lib/media-url";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [teamRows, standingRows, matchRows, topSoldRows] = await Promise.all([
      db.query.teams.findMany({
        columns: {
          id: true,
          name: true,
          logo_url: true,
          color_theme: true,
          owner_name: true,
        },
        with: {
          players: {
            columns: {
              id: true,
              full_name: true,
              sold_price: true,
            },
          },
        },
      }),
      db.query.teamStandings.findMany({
        orderBy: [desc(teamStandings.points)],
        with: {
          team: {
            columns: { id: true, name: true, logo_url: true },
          },
        },
      }),
      db.query.matches.findMany({
        orderBy: [asc(matches.match_date)],
        with: {
          team_a: { columns: { id: true, name: true, logo_url: true } },
          team_b: { columns: { id: true, name: true, logo_url: true } },
        },
      }),
      db
        .select({
          id: players.id,
          full_name: players.full_name,
          sold_price: players.sold_price,
          photo_url: players.photo_url,
          playing_position: players.playing_position,
          team_id: players.team_id,
        })
        .from(players)
        .where(eq(players.auction_status, "sold"))
        .orderBy(desc(players.sold_price))
        .limit(1),
    ]);

    const mappedTeams = teamRows.map((t) => ({
      ...t,
      logo_url: toPublicLogoUrl(t.id, t.logo_url),
    }));

    const mappedStandings = standingRows.map((s) => ({
      team_id: s.team_id,
      played: s.played ?? 0,
      wins: s.wins ?? 0,
      losses: s.losses ?? 0,
      won: s.wins ?? 0,
      lost: s.losses ?? 0,
      points: s.points ?? 0,
      team: s.team
        ? { ...s.team, logo_url: toPublicLogoUrl(s.team.id, s.team.logo_url) }
        : null,
    }));

    const mappedMatches = matchRows.map((m) => ({
      ...m,
      team_a: m.team_a
        ? { ...m.team_a, logo_url: toPublicLogoUrl(m.team_a.id, m.team_a.logo_url) }
        : null,
      team_b: m.team_b
        ? { ...m.team_b, logo_url: toPublicLogoUrl(m.team_b.id, m.team_b.logo_url) }
        : null,
    }));

    const topPlayer = topSoldRows[0]
      ? {
          ...topSoldRows[0],
          photo_url: toPublicPhotoUrl(topSoldRows[0].id, topSoldRows[0].photo_url),
        }
      : null;

    return NextResponse.json(
      {
        teams: mappedTeams,
        standings: mappedStandings,
        matches: mappedMatches,
        topPlayer,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (err: any) {
    console.error("Public home error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to load home data" },
      { status: 500 }
    );
  }
}
