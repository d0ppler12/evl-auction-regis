import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { and, asc, eq } from "drizzle-orm";
import { db, ownerShortlists, players, teamOwners, teams } from "@/db";
import { verifyToken } from "@/lib/auth-utils";
import type { ShortlistResponse } from "@/lib/use-shortlist";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// A shortlist is only for its owner: the owner always comes from the signed-in session,
// never from the request, and no cache may keep the answer.
function privateJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

function getSignedInPlayerId(): string | null {
  const token = cookies().get("player_token")?.value;
  const id = token ? verifyToken(token)?.id : null;
  return typeof id === "string" && UUID.test(id) ? id : null;
}

export async function GET() {
  const ownerId = getSignedInPlayerId();
  if (!ownerId) return privateJson({ error: "Not authenticated" }, 401);

  try {
    const [[team], rows] = await db.batch([
      db
        .select({ id: teams.id, name: teams.name })
        .from(teamOwners)
        .innerJoin(teams, eq(teams.id, teamOwners.team_id))
        .where(eq(teamOwners.player_id, ownerId)),
      db
        .select({ player_id: ownerShortlists.player_id })
        .from(ownerShortlists)
        .where(eq(ownerShortlists.owner_player_id, ownerId))
        .orderBy(asc(ownerShortlists.created_at)),
    ]);

    const body: ShortlistResponse = team
      ? { team, ownerId, playerIds: rows.map((r) => r.player_id) }
      : { team: null, ownerId, playerIds: [] };
    return privateJson(body);
  } catch (err) {
    console.error("Shortlist fetch error:", err);
    return privateJson({ error: "Failed to load your shortlist" }, 500);
  }
}

/** Adds or removes one player: `{ playerId, shortlisted }`. */
export async function PUT(req: NextRequest) {
  const ownerId = getSignedInPlayerId();
  if (!ownerId) return privateJson({ error: "Not authenticated" }, 401);

  const body = await req.json().catch(() => null);
  const playerId = body?.playerId;
  if (
    typeof playerId !== "string" ||
    !UUID.test(playerId) ||
    typeof body.shortlisted !== "boolean" ||
    playerId === ownerId
  ) {
    return privateJson({ error: "Invalid player" }, 400);
  }

  try {
    const [[owner], [player]] = await db.batch([
      db
        .select({ team_id: teamOwners.team_id })
        .from(teamOwners)
        .where(eq(teamOwners.player_id, ownerId)),
      db.select({ id: players.id }).from(players).where(eq(players.id, playerId)),
    ]);
    if (!owner) return privateJson({ error: "Only team owners have a shortlist" }, 403);

    if (!body.shortlisted) {
      await db
        .delete(ownerShortlists)
        .where(
          and(
            eq(ownerShortlists.owner_player_id, ownerId),
            eq(ownerShortlists.player_id, playerId)
          )
        );
    } else {
      if (!player) return privateJson({ error: "Player not found" }, 404);
      await db
        .insert(ownerShortlists)
        .values({ owner_player_id: ownerId, player_id: playerId })
        .onConflictDoNothing();
    }
    return privateJson({ success: true });
  } catch (err) {
    console.error("Shortlist save error:", err);
    return privateJson({ error: "Couldn't save your shortlist" }, 500);
  }
}
