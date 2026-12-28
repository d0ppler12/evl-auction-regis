import { eq, sql } from "drizzle-orm";
import { db, matches } from "@/db";
import { publishAblyEvent } from "@/lib/ably-server";
import {
  queueMatchCompletedSafely,
  queueMatchReminderSafely,
  queueMatchVideoSafely,
} from "@/lib/alert-queue";
import { parseVideoUrls } from "@/lib/match-video";
import { parsePointLog } from "@/lib/point-log";
import { revalidateMatchData } from "@/lib/public-cache";
import { countSetsWon, parseSetScores } from "@/lib/set-scores";
import { recalculateStandings } from "@/lib/standings";

/** A change that was refused, with the HTTP status to answer with. */
export class MatchUpdateError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

function parseOrReject<T>(parse: () => T): T {
  try {
    return parse();
  } catch (e: any) {
    throw new MatchUpdateError(e.message, 400);
  }
}

/**
 * Notes when the match starts and ends. The old status is read inside the update, so saving a
 * match again, or reopening it to fix a score, keeps its start.
 */
function getTimeUpdates(status: unknown) {
  switch (status) {
    case "live":
      return {
        started_at: sql`CASE WHEN ${matches.status} IN ('live', 'completed') THEN ${matches.started_at} ELSE now() END`,
      };
    case "completed":
      return {
        ended_at: sql`CASE WHEN ${matches.status} = 'live' THEN now() ELSE ${matches.ended_at} END`,
      };
    case "scheduled":
      // Started by mistake, so what was noted belongs to no match.
      return { started_at: null, ended_at: null, video_urls: [] };
    default:
      return {};
  }
}

/**
 * Saves changes to a match and updates everything that follows from them: live screens, the
 * points table, alerts and cached pages. The caller checks who may make the change.
 */
export async function updateMatch(matchId: string, body: Record<string, any>) {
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
    updates.set_scores = parseOrReject(() => parseSetScores(body.set_scores));
    // Set scores decide the sets won. Without any, the admin can still enter the totals.
    if (updates.set_scores.length > 0) Object.assign(updates, countSetsWon(updates.set_scores));
  }
  if ("point_log" in body) {
    updates.point_log = parseOrReject(() => parsePointLog(body.point_log));
  }
  if ("points_team_a" in body) updates.points_team_a = Number(body.points_team_a) || 0;
  if ("points_team_b" in body) updates.points_team_b = Number(body.points_team_b) || 0;
  if ("current_set" in body) updates.current_set = Number(body.current_set) || 1;
  if ("match_type" in body) updates.match_type = body.match_type;
  if ("bracket_round" in body) updates.bracket_round = body.bracket_round || null;
  if ("video_urls" in body) {
    updates.video_urls = parseOrReject(() => parseVideoUrls(body.video_urls));
  }

  // Reopening a completed match has to take its result back out of the points table.
  const wasCompleted =
    "status" in body &&
    body.status !== "completed" &&
    (
      await db.select({ status: matches.status }).from(matches).where(eq(matches.id, matchId))
    )[0]?.status === "completed";

  const [updated] = await db
    .update(matches)
    .set({ ...updates, ...getTimeUpdates(body.status) })
    .where(eq(matches.id, matchId))
    .returning();

  if (!updated) throw new MatchUpdateError("Match not found", 404);

  await publishAblyEvent("evl_fixtures_sync", "match_updated", {
    id: matchId,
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
  if (body.status === "completed") {
    await queueMatchCompletedSafely(updated.id);
    if (updated.started_at && updated.video_urls.length === 0) await queueMatchVideoSafely();
  }

  revalidateMatchData();
  return updated;
}
