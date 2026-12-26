import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { db, matches, players, pushSubscriptions, sentAlerts, teams } from "@/db";
import type { MatchReminder, SoldAlert } from "@/lib/alert-queue";
import { formatPoints } from "@/lib/auction-summary";
import { parseMatchTime } from "@/lib/format-datetime";
import { getMatchStart } from "@/lib/match-calendar";
import { sendPush } from "@/lib/push";

/** True only the first time, because the queue can deliver the same alert twice. */
async function claimAlert(key: string) {
  const claimed = await db.insert(sentAlerts).values({ key }).onConflictDoNothing().returning();
  return claimed.length > 0;
}

/** Phones following one of these teams, or every team. */
function followsTeams(teamIds: string[]) {
  return or(isNull(pushSubscriptions.team_id), inArray(pushSubscriptions.team_id, teamIds));
}

export async function sendMatchReminder({ matchId, startsAt }: MatchReminder) {
  const match = await db.query.matches.findFirst({
    where: eq(matches.id, matchId),
    with: { team_a: { columns: { name: true } }, team_b: { columns: { name: true } } },
  });
  // Moved, started or cancelled since the reminder was queued. A move queues its own reminder.
  if (match?.status !== "scheduled") return;
  if (getMatchStart(match)?.toISOString() !== startsAt) return;

  const secondsLeft = Math.round((new Date(startsAt).getTime() - Date.now()) / 1000);
  if (secondsLeft < 60) return;

  const phones = await db
    .select()
    .from(pushSubscriptions)
    .where(
      and(pushSubscriptions.match_alerts, followsTeams([match.team_a_id, match.team_b_id]))
    );
  if (!(await claimAlert(`match:${matchId}:${startsAt}`))) return;

  const teamNames = `${match.team_a.name} vs ${match.team_b.name}`;
  const minutes = Math.round(secondsLeft / 60);
  const when = `in ${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  const details = [parseMatchTime(match.match_time)?.label, match.venue].filter(Boolean).join(", ");
  const link = { url: "/fixtures", tag: `match-${matchId}` };

  await Promise.all([
    sendPush(
      phones.filter((p) => p.team_id),
      { title: `Your team plays ${when}`, body: `${teamNames}\n${details}`, ...link },
      secondsLeft
    ),
    sendPush(
      phones.filter((p) => !p.team_id),
      { title: `${teamNames} ${when}`, body: details, ...link },
      secondsLeft
    ),
  ]);
}

export async function sendSoldAlert({ playerId, teamId, price, soldAt }: SoldAlert) {
  const [sale] = await db
    .select({ player: players.full_name, team: teams.name })
    .from(players)
    .innerJoin(teams, eq(teams.id, players.team_id))
    .where(
      and(
        eq(players.id, playerId),
        eq(players.team_id, teamId),
        eq(players.sold_price, price),
        eq(players.auction_status, "sold")
      )
    );
  if (!sale) return; // the admin undid the sale

  const phones = await db
    .select()
    .from(pushSubscriptions)
    .where(and(pushSubscriptions.sold_alerts, followsTeams([teamId])));
  if (!(await claimAlert(`sold:${playerId}:${soldAt}`))) return;

  await sendPush(
    phones,
    {
      title: `Sold to ${sale.team}!`,
      body: `${sale.player} for ${formatPoints(price)}`,
      url: "/auction",
      tag: `sold-${playerId}`,
    },
    3600
  );
}
