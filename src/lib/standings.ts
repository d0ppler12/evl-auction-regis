import { eq, sql } from "drizzle-orm";
import { db, matches, teams, teamStandings } from "@/db";

/** Rebuilds the points table from completed league matches. Knockout results don't count. */
export async function recalculateStandings() {
  const [allTeams, completedMatches] = await Promise.all([
    db.select({ id: teams.id }).from(teams),
    db
      .select({
        team_a_id: matches.team_a_id,
        team_b_id: matches.team_b_id,
        match_type: matches.match_type,
        sets_team_a: matches.sets_team_a,
        sets_team_b: matches.sets_team_b,
      })
      .from(matches)
      .where(eq(matches.status, "completed")),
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
    if (match.match_type === "knockout") continue;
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
  const rows = Array.from(standings, ([team_id, row]) => ({ team_id, ...row, updated_at: now }));
  if (rows.length > 0) {
    // One statement for the whole table, so a finished match costs Neon a single write.
    await db
      .insert(teamStandings)
      .values(rows)
      .onConflictDoUpdate({
        target: teamStandings.team_id,
        set: {
          played: sql`excluded.played`,
          wins: sql`excluded.wins`,
          losses: sql`excluded.losses`,
          sets_won: sql`excluded.sets_won`,
          sets_lost: sql`excluded.sets_lost`,
          points: sql`excluded.points`,
          updated_at: sql`excluded.updated_at`,
        },
      });
  }

  return standings;
}
