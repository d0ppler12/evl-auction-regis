import { send } from "@vercel/queue";
import { getMatchStart } from "@/lib/match-calendar";

export type MatchReminder = { type: "match"; matchId: string; startsAt: string };
export type MatchCompleted = { type: "completed"; matchId: string };
export type SoldAlert = {
  type: "sold";
  playerId: string;
  teamId: string;
  price: number;
  soldAt: string;
};
/** Not an alert: looks for finished matches in the YouTube stream. */
export type MatchVideoSearch = { type: "video" };
export type Alert = MatchReminder | MatchCompleted | SoldAlert;

type ReminderMatch = {
  id: string;
  status: string | null;
  match_date: string | null;
  match_time: string | null;
};

const REMIND_BEFORE_MS = 30 * 60_000;

// The daily plan runs within 15 minutes of its set time, so look a little past the next one.
const PLAN_AHEAD_MS = 25 * 60 * 60_000;

// Gives the admin a moment to undo a mistaken sale or result before anyone hears about it.
const UNDO_DELAY_SECONDS = 10;

/**
 * Holds a reminder in the queue until 30 minutes before the match. It's sent only for a day's
 * first two matches, because finished matches announce the later ones. Matches further away
 * are left to the daily plan. Queueing a match twice is safe: only one alert is sent.
 */
export async function queueMatchReminder(match: ReminderMatch) {
  const start = getMatchStart(match);
  const now = Date.now();
  if (match.status !== "scheduled" || !start || start.getTime() <= now) return;

  const waitMs = Math.max(0, start.getTime() - REMIND_BEFORE_MS - now);
  if (waitMs > PLAN_AHEAD_MS) return;

  const alert: MatchReminder = {
    type: "match",
    matchId: match.id,
    startsAt: start.toISOString(),
  };
  const delaySeconds = Math.ceil(waitMs / 1000);
  await send("alerts", alert, { delaySeconds, retentionSeconds: delaySeconds + 1800 });
}

/** For admin actions, which must succeed even when an alert can't be queued. */
export async function queueMatchReminderSafely(match: ReminderMatch) {
  if (!process.env.VAPID_PRIVATE_KEY) return;
  try {
    await queueMatchReminder(match);
  } catch (err) {
    console.error("Failed to queue match reminder:", err);
  }
}

async function queueSoonSafely(alert: MatchCompleted | SoldAlert) {
  if (!process.env.VAPID_PRIVATE_KEY) return;
  try {
    await send("alerts", alert, { delaySeconds: UNDO_DELAY_SECONDS, retentionSeconds: 1800 });
  } catch (err) {
    console.error(`Failed to queue ${alert.type} alert:`, err);
  }
}

/** Alerts the teams that play after the next match. Safe to call again for the same result. */
export function queueMatchCompletedSafely(matchId: string) {
  return queueSoonSafely({ type: "completed", matchId });
}

/** Asks YouTube outside the request, so ending a match never waits for it. */
export async function queueMatchVideoSafely() {
  if (!process.env.YOUTUBE_API_KEY) return;
  const search: MatchVideoSearch = { type: "video" };
  try {
    await send("alerts", search, { delaySeconds: UNDO_DELAY_SECONDS, retentionSeconds: 1800 });
  } catch (err) {
    console.error("Failed to queue the match video search:", err);
  }
}

export function queueSoldAlertSafely(sale: Omit<SoldAlert, "type">) {
  return queueSoonSafely({ type: "sold", ...sale });
}
