import { NextRequest, NextResponse } from "next/server";
import { db, teamStandings } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { revalidatePublicData } from "@/lib/public-cache";
import { recalculateStandings } from "@/lib/standings";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const rows = await db.query.teamStandings.findMany({
      with: {
        team: {
          columns: {
            id: true,
            name: true,
            logo_url: true,
            color_theme: true,
            group_name: true,
            playing_this_season: true,
          },
        },
      },
    });

    const data = rows.filter((row) => row.team?.playing_this_season);
    data.sort((a, b) => {
      if ((b.points || 0) !== (a.points || 0)) {
        return (b.points || 0) - (a.points || 0);
      }
      const diffA = (a.sets_won || 0) - (a.sets_lost || 0);
      const diffB = (b.sets_won || 0) - (b.sets_lost || 0);
      return diffB - diffA;
    });

    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST() {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    await recalculateStandings();
    revalidatePublicData();
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const body = await req.json();
    if (!Array.isArray(body)) {
      return NextResponse.json({ error: "Expected standings array" }, { status: 400 });
    }

    const now = new Date().toISOString();
    for (const row of body) {
      if (!row.team_id) continue;
      await db
        .insert(teamStandings)
        .values({
          team_id: row.team_id,
          played: Number(row.played) || 0,
          wins: Number(row.wins) || 0,
          losses: Number(row.losses) || 0,
          sets_won: Number(row.sets_won) || 0,
          sets_lost: Number(row.sets_lost) || 0,
          points: Number(row.points) || 0,
          updated_at: now,
        })
        .onConflictDoUpdate({
          target: teamStandings.team_id,
          set: {
            played: Number(row.played) || 0,
            wins: Number(row.wins) || 0,
            losses: Number(row.losses) || 0,
            sets_won: Number(row.sets_won) || 0,
            sets_lost: Number(row.sets_lost) || 0,
            points: Number(row.points) || 0,
            updated_at: now,
          },
        });
    }

    revalidatePublicData();
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
