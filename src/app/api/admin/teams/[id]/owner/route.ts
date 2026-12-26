import { NextRequest, NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { db, players, teamOwners, teams } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";

/** Sets whose player profile shows this team's private shortlist: `{ player_id }`, or null. */
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!isAdminAuthenticated()) return unauthorizedResponse();

  try {
    const playerId: string | null = (await request.json()).player_id || null;

    if (!playerId) {
      await db.delete(teamOwners).where(eq(teamOwners.team_id, params.id));
      return NextResponse.json({ owner_player_id: null });
    }

    const [[team], [player], [otherTeam]] = await db.batch([
      db.select({ id: teams.id }).from(teams).where(eq(teams.id, params.id)),
      db.select({ id: players.id }).from(players).where(eq(players.id, playerId)),
      db
        .select({ name: teams.name })
        .from(teamOwners)
        .innerJoin(teams, eq(teams.id, teamOwners.team_id))
        .where(and(eq(teamOwners.player_id, playerId), ne(teamOwners.team_id, params.id))),
    ]);
    if (!team) return NextResponse.json({ error: "Team not found" }, { status: 404 });
    if (!player) return NextResponse.json({ error: "Player not found" }, { status: 404 });
    if (otherTeam) {
      return NextResponse.json(
        { error: `This player is already set as the owner of ${otherTeam.name}` },
        { status: 409 }
      );
    }

    await db
      .insert(teamOwners)
      .values({ team_id: params.id, player_id: playerId })
      .onConflictDoUpdate({ target: teamOwners.team_id, set: { player_id: playerId } });
    return NextResponse.json({ owner_player_id: playerId });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
