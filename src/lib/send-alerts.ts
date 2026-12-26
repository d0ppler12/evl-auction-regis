import { and, eq, inArray, isNull, like, ne, or } from "drizzle-orm";
import { db, matches, players, pushSubscriptions, sentAlerts, teams } from "@/db";
import type { MatchCompleted, MatchReminder, SoldAlert } from "@/lib/alert-queue";
import { formatPoints } from "@/lib/auction-summary";
import { parseMatchTime } from "@/lib/format-datetime";
import { getMatchStart } from "@/lib/match-calendar";
import { sendPush } from "@/lib/push";

/** True only the first time, because the queue can deliver the same alert twice. */
async function claimAlert(key: string) {
  const claimed = await db.insert(sentAlerts).values({ key }).onConflictDoNothing().returning();
  return claimed.length > 0;
}

/**
 * Claims the alert for a match's start time. Only the last announced time is remembered, so a
 * match that's moved and then moved back is announced again.
 */
async function claimMatchAlert(matchId: string, startsAt: string | null) {
  const prefix = `match:${matchId}:`;
  const key = `${prefix}${startsAt}`;
  await db
    .delete(sentAlerts)
    .where(and(like(sentAlerts.key, `${prefix}%`), ne(sentAlerts.key, key)));
  return claimAlert(key);
}

/** Phones following one of these teams, or every team. */
function followsTeams(teamIds: string[]) {
  return or(isNull(pushSubscriptions.team_id), inArray(pushSubscriptions.team_id, teamIds));
}

/** A day's matches in playing order. Matches without a readable time come last. */
async function loadMatchDay(date: string) {
  const day = await db.query.matches.findMany({
    where: eq(matches.match_date, date),
    with: { team_a: { columns: { name: true } }, team_b: { columns: { name: true } } },
  });
  const startOf = (match: (typeof day)[number]) => getMatchStart(match)?.getTime() ?? Infinity;
  return day.sort((a, b) => (startOf(a) < startOf(b) ? -1 : startOf(a) > startOf(b) ? 1 : 0));
}

type DayMatch = Awaited<ReturnType<typeof loadMatchDay>>[number];

/**
 * Alerts a match's followers, unless its start time is the last one they heard.
 * `when` completes "Your team plays ...".
 */
async function alertFollowers(match: DayMatch, when: string, ttlSeconds: number) {
  const phones = await db
    .select()
    .from(pushSubscriptions)
    .where(
      and(pushSubscriptions.match_alerts, followsTeams([match.team_a_id, match.team_b_id]))
    );
  const startsAt = getMatchStart(match)?.toISOString() ?? match.match_date;
  if (!(await claimMatchAlert(match.id, startsAt))) return;

  const teamNames = `${match.team_a.name} vs ${match.team_b.name}`;
  const time = parseMatchTime(match.match_time)?.label;
  const details = [time && `Scheduled for ${time}`, match.venue].filter(Boolean).join(", ");
  const link = { url: `/match/${match.id}`, tag: `match-${match.id}` };

  await Promise.all([
    sendPush(
      phones.filter((p) => p.team_id),
      { title: `Your team plays ${when}`, body: `${teamNames}\n${details}`, ...link },
      ttlSeconds
    ),
    sendPush(
      phones.filter((p) => !p.team_id),
      { title: `${teamNames} ${when}`, body: details, ...link },
      ttlSeconds
    ),
  ]);
}

/** Reminds followers of a day's first two matches, which no finished match can announce. */
export async function sendMatchReminder({ matchId, startsAt }: MatchReminder) {
  const secondsLeft = Math.round((new Date(startsAt).getTime() - Date.now()) / 1000);
  if (secondsLeft < 60) return;

  const [found] = await db
    .select({ date: matches.match_date })
    .from(matches)
    .where(eq(matches.id, matchId));
  if (!found?.date) return;

  const match = (await loadMatchDay(found.date)).slice(0, 2).find((m) => m.id === matchId);
  // Moved, started or cancelled since the reminder was queued. A move queues its own reminder.
  if (match?.status !== "scheduled") return;
  if (getMatchStart(match)?.toISOString() !== startsAt) return;

  const minutes = Math.round(secondsLeft / 60);
  await alertFollowers(match, `in ${minutes} ${minutes === 1 ? "minute" : "minutes"}`, secondsLeft);
}

/** When a match finishes, alerts the teams that play after the next match that day. */
export async function sendAfterNextAlert({ matchId }: MatchCompleted) {
  const [completed] = await db
    .select({ date: matches.match_date, status: matches.status })
    .from(matches)
    .where(eq(matches.id, matchId));
  // The admin may have reopened the match since.
  if (completed?.status !== "completed" || !completed.date) return;

  const day = await loadMatchDay(completed.date);
  // A match that's already live is the next one, whatever its scheduled time.
  const [, afterNext] = [
    ...day.filter((m) => m.status === "live"),
    ...day.filter((m) => m.status === "scheduled"),
  ];
  if (afterNext?.status !== "scheduled") return;

  await alertFollowers(afterNext, "after the next match", 1800);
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
