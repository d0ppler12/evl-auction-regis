import { eq } from "drizzle-orm";
import { db, matches, teams, teamStandings } from "@/db";

export async function recalculateStandings() {
  const [allTeams, completedMatches] = await Promise.all([
    db.select({ id: teams.id }).from(teams),
    db.select().from(matches).where(eq(matches.status, "completed")),
  ]);

  const standings = new Map<
    string,
    {
      played: number;
      wins: number;
      losses: number;
      sets_won: number;
      sets_lost: number;
      points: number;
    }
  >();

  for (const team of allTeams) {
    standings.set(team.id, {
      played: 0,
      wins: 0,
      losses: 0,
      sets_won: 0,
      sets_lost: 0,
      points: 0,
    });
  }

  for (const match of completedMatches) {
    const a = standings.get(match.team_a_id);
    const b = standings.get(match.team_b_id);
    if (!a || !b) continue;

    a.played += 1;
    b.played += 1;

    const setsA = match.sets_team_a || 0;
    const setsB = match.sets_team_b || 0;

    a.sets_won += setsA;
    a.sets_lost += setsB;
    b.sets_won += setsB;
    b.sets_lost += setsA;

    if (setsA > setsB) {
      a.wins += 1;
      a.points += 3;
      b.losses += 1;
    } else if (setsB > setsA) {
      b.wins += 1;
      b.points += 3;
      a.losses += 1;
    }
  }

  const now = new Date().toISOString();
  for (const [teamId, row] of Array.from(standings.entries())) {
    await db
      .insert(teamStandings)
      .values({
        team_id: teamId,
        ...row,
        updated_at: now,
      })
      .onConflictDoUpdate({
        target: teamStandings.team_id,
        set: {
          played: row.played,
          wins: row.wins,
          losses: row.losses,
          sets_won: row.sets_won,
          sets_lost: row.sets_lost,
          points: row.points,
          updated_at: now,
        },
      });
  }

  return standings;
}
