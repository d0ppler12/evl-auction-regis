import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, matches } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { recalculateStandings } from "@/lib/standings";
import { revalidatePublicData } from "@/lib/public-cache";
import { publishAblyEvent } from "@/lib/ably-server";
import { queueMatchCompletedSafely, queueMatchReminderSafely } from "@/lib/alert-queue";
import { countSetsWon, parseSetScores } from "@/lib/set-scores";
import { parsePointLog } from "@/lib/point-log";

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!isAdminAuthenticated()) return unauthorizedResponse();

  try {
    const body = await request.json();
    const updates: Partial<typeof matches.$inferInsert> = {
      updated_at: new Date().toISOString(),
    };

    if ("team_a_id" in body) updates.team_a_id = body.team_a_id;
    if ("team_b_id" in body) updates.team_b_id = body.team_b_id;
    if ("match_date" in body) updates.match_date = body.match_date || null;
    if ("match_time" in body) updates.match_time = body.match_time || null;
    if ("venue" in body) updates.venue = body.venue;
    if ("status" in body) updates.status = body.status;
    if ("sets_team_a" in body) updates.sets_team_a = Number(body.sets_team_a) || 0;
    if ("sets_team_b" in body) updates.sets_team_b = Number(body.sets_team_b) || 0;
    if ("set_scores" in body) {
      try {
        updates.set_scores = parseSetScores(body.set_scores);
      } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 400 });
      }
      // Set scores decide the sets won. Without any, the admin can still enter the totals.
      if (updates.set_scores.length > 0) Object.assign(updates, countSetsWon(updates.set_scores));
    }
    try {
      if ("point_log" in body) updates.point_log = parsePointLog(body.point_log);
    } catch (e: any) {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }
    if ("points_team_a" in body) updates.points_team_a = Number(body.points_team_a) || 0;
    if ("points_team_b" in body) updates.points_team_b = Number(body.points_team_b) || 0;
    if ("current_set" in body) updates.current_set = Number(body.current_set) || 1;
    if ("match_type" in body) updates.match_type = body.match_type;
    if ("bracket_round" in body) updates.bracket_round = body.bracket_round || null;

    // Reopening a completed match has to take its result back out of the points table.
    const wasCompleted =
      "status" in body &&
      body.status !== "completed" &&
      (
        await db.select({ status: matches.status }).from(matches).where(eq(matches.id, params.id))
      )[0]?.status === "completed";

    const [updated] = await db
      .update(matches)
      .set(updates)
      .where(eq(matches.id, params.id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }

    await publishAblyEvent("evl_fixtures_sync", "match_updated", {
      id: params.id,
      match: updated,
    });

    const changesResult = ["status", "set_scores", "sets_team_a", "sets_team_b"].some(
      (field) => field in body
    );
    if (wasCompleted || (updated.status === "completed" && changesResult)) {
      await recalculateStandings();
    }

    if ("match_date" in body || "match_time" in body || "status" in body) {
      await queueMatchReminderSafely(updated);
    }
    if (body.status === "completed") await queueMatchCompletedSafely(updated.id);

    revalidatePublicData();
    return NextResponse.json(updated);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!isAdminAuthenticated()) return unauthorizedResponse();

  try {
    await db.delete(matches).where(eq(matches.id, params.id));
    await recalculateStandings();
    await publishAblyEvent("evl_fixtures_sync", "match_updated", {
      id: params.id,
      deleted: true,
    });
    revalidatePublicData();
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
