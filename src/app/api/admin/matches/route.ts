import { NextRequest, NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db, matches } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { revalidatePublicData } from "@/lib/public-cache";
import { publishAblyEvent } from "@/lib/ably-server";
import { findTeamNotPlaying } from "@/lib/season-teams";
import { recalculateStandings } from "@/lib/standings";
import { queueMatchReminderSafely } from "@/lib/alert-queue";
import { countSetsWon, parseSetScores, type SetScore } from "@/lib/set-scores";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const data = await db.query.matches.findMany({
      orderBy: [asc(matches.match_date), asc(matches.match_time)],
      with: {
        team_a: {
          columns: { id: true, name: true, logo_url: true, color_theme: true },
        },
        team_b: {
          columns: { id: true, name: true, logo_url: true, color_theme: true },
        },
      },
    });
    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const body = await request.json();
    let setScores: SetScore[];
    try {
      setScores = parseSetScores(body.set_scores ?? []);
    } catch (e: any) {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }

    const absentTeam = await findTeamNotPlaying([body.team_a_id, body.team_b_id]);
    if (absentTeam) {
      return NextResponse.json(
        { error: `${absentTeam} isn't playing this season` },
        { status: 400 }
      );
    }

    const [created] = await db
      .insert(matches)
      .values({
        team_a_id: body.team_a_id,
        team_b_id: body.team_b_id,
        match_date: body.match_date || null,
        match_time: body.match_time || null,
        venue: body.venue || "Eternia Arena",
        status: body.status || "scheduled",
        match_type: body.match_type || "league",
        bracket_round: body.bracket_round || null,
        set_scores: setScores,
        ...(setScores.length > 0
          ? countSetsWon(setScores)
          : {
              sets_team_a: Number(body.sets_team_a) || 0,
              sets_team_b: Number(body.sets_team_b) || 0,
            }),
      })
      .returning();

    if (created.status === "completed") await recalculateStandings();

    await queueMatchReminderSafely(created);

    revalidatePublicData();
    await publishAblyEvent("evl_fixtures_sync", "match_updated", { id: created.id });
    return NextResponse.json(created, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
