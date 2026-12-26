import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db, matches, players, teams } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const [teamCount, playerCount, soldCount, scheduledCount] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(teams),
      db.select({ count: sql<number>`count(*)::int` }).from(players),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(players)
        .where(eq(players.auction_status, "sold")),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(matches)
        .where(eq(matches.status, "scheduled")),
    ]);

    return NextResponse.json({
      totalTeams: teamCount[0]?.count ?? 0,
      playersRegistered: playerCount[0]?.count ?? 0,
      soldPlayers: soldCount[0]?.count ?? 0,
      upcomingMatches: scheduledCount[0]?.count ?? 0,
    });
  } catch (err: any) {
    console.error("Admin stats error:", err);
    return NextResponse.json({ error: err?.message || "Stats failed" }, { status: 500 });
  }
}
