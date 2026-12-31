import { NextResponse } from "next/server";
import { asc, desc } from "drizzle-orm";
import { db, matches, teamStandings } from "@/db";
import { toPublicLogoUrl } from "@/lib/media-url";
import { cachePublicData } from "@/lib/public-cache";
import { PLAYING_THIS_SEASON } from "@/lib/season-teams";

export const dynamic = "force-dynamic";

const loadHome = cachePublicData(
  "home",
  async () => {
    const [teamRows, standingRows, matchRows] = await Promise.all([
      db.query.teams.findMany({
        where: PLAYING_THIS_SEASON,
        columns: {
          id: true,
          name: true,
          logo_url: true,
          color_theme: true,
          owner_name: true,
        },
      }),
      db.query.teamStandings.findMany({
        orderBy: [desc(teamStandings.points)],
        with: {
          team: {
            columns: { id: true, name: true, logo_url: true, playing_this_season: true },
          },
        },
      }),
      db.query.matches.findMany({
        orderBy: [asc(matches.match_date)],
        columns: {
          id: true,
          match_date: true,
          match_time: true,
          venue: true,
          status: true,
          sets_team_a: true,
          sets_team_b: true,
          current_set: true,
          points_team_a: true,
          points_team_b: true,
        },
        with: {
          team_a: { columns: { id: true, name: true, logo_url: true } },
          team_b: { columns: { id: true, name: true, logo_url: true } },
        },
      }),
    ]);

    const mappedTeams = teamRows.map((t) => ({
      ...t,
      logo_url: toPublicLogoUrl(t.id, t.logo_url),
    }));

    const mappedStandings = standingRows.filter((s) => s.team?.playing_this_season).map((s) => ({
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

    return {
      teams: mappedTeams,
      standings: mappedStandings,
      matches: mappedMatches,
    };
  }
);

export async function GET() {
  try {
    return NextResponse.json(
      await loadHome(),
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
