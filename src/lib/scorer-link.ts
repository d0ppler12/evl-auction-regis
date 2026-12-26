import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db, matches, scorerLinks } from "@/db";
import { MatchUpdateError, updateMatch } from "@/lib/update-match";

const TOKEN_FORMAT = /^[\w-]{22}$/;
const MAX_NUMBER = 200;

/** The match's scorer link, or null when it has none. */
export async function getScorerToken(matchId: string) {
  const [link] = await db
    .select({ token: scorerLinks.token })
    .from(scorerLinks)
    .where(eq(scorerLinks.match_id, matchId));
  return link?.token ?? null;
}

/** Turns the match's scorer link on. A link that is already on stays the same. */
export async function createScorerToken(matchId: string) {
  await db
    .insert(scorerLinks)
    .values({ match_id: matchId, token: crypto.randomBytes(16).toString("base64url") })
    .onConflictDoNothing({ target: scorerLinks.match_id });
  return getScorerToken(matchId);
}

export async function deleteScorerToken(matchId: string) {
  await db.delete(scorerLinks).where(eq(scorerLinks.match_id, matchId));
}

/** The match a scorer link opens. Throws when the link is wrong or was turned off. */
export async function loadScorerMatch(token: string) {
  const [link] = TOKEN_FORMAT.test(token)
    ? await db
        .select({ match_id: scorerLinks.match_id })
        .from(scorerLinks)
        .where(eq(scorerLinks.token, token))
    : [];
  const match =
    link &&
    (await db.query.matches.findFirst({
      where: eq(matches.id, link.match_id),
      columns: {
        id: true,
        team_a_id: true,
        team_b_id: true,
        status: true,
        sets_team_a: true,
        sets_team_b: true,
        points_team_a: true,
        points_team_b: true,
        current_set: true,
        set_scores: true,
        point_log: true,
      },
      with: {
        team_a: { columns: { id: true, name: true } },
        team_b: { columns: { id: true, name: true } },
      },
    }));
  if (!match) throw new MatchUpdateError("This scoring link is turned off", 404);
  return match;
}

const NUMBER_FIELDS = [
  "sets_team_a",
  "sets_team_b",
  "points_team_a",
  "points_team_b",
  "current_set",
];

/**
 * Saves a volunteer's scoring. Only the score, starting or ending the match, and swapping its two
 * teams are allowed; anything else sent is ignored. A finished match can't be changed.
 */
export async function updateScorerMatch(token: string, body: Record<string, any>) {
  const match = await loadScorerMatch(token);
  if (match.status === "completed") {
    throw new MatchUpdateError("This match is finished. Ask the organiser to reopen it", 409);
  }

  const updates: Record<string, any> = {};
  for (const field of NUMBER_FIELDS) {
    if (!(field in body)) continue;
    const value = body[field] ?? 0;
    if (!Number.isInteger(value) || value < 0 || value > MAX_NUMBER) {
      throw new MatchUpdateError("The score is not valid", 400);
    }
    updates[field] = value;
  }
  if ("set_scores" in body) updates.set_scores = body.set_scores;
  if ("point_log" in body) updates.point_log = body.point_log;

  if ("status" in body) {
    if (body.status !== "live" && body.status !== "completed") {
      throw new MatchUpdateError("The match status is not valid", 400);
    }
    updates.status = body.status;
  }

  if ("team_a_id" in body || "team_b_id" in body) {
    const { team_a_id, team_b_id } = body;
    const isSamePair =
      (team_a_id === match.team_a_id && team_b_id === match.team_b_id) ||
      (team_a_id === match.team_b_id && team_b_id === match.team_a_id);
    if (!isSamePair) throw new MatchUpdateError("The teams are not valid", 400);
    Object.assign(updates, { team_a_id, team_b_id });
  }

  await updateMatch(match.id, updates);
}
