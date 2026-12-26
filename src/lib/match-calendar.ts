import { parseMatchTime } from "@/lib/format-datetime";

export type CalendarMatch = {
  id: string;
  match_date: string | null;
  match_time: string | null;
  match_type: string | null;
  bracket_round: string | null;
  team_a: { name: string } | null;
  team_b: { name: string } | null;
};

type CalendarEvent = {
  title: string;
  details: string;
  start: Date;
  end: Date;
};

const ROUND_TITLES: Record<string, string> = {
  quarter_final: "Quarter final",
  semi_final: "Semi final",
  final: "Final",
};

// League matches are scheduled 30 minutes apart; knockout matches run longer.
const LEAGUE_MINUTES = 30;
const KNOCKOUT_MINUTES = 60;

/** Returns null until the match has both a date and a readable time (in India). */
export function getMatchStart(match: Pick<CalendarMatch, "match_date" | "match_time">): Date | null {
  const time = parseMatchTime(match.match_time);
  const midnight = new Date(`${match.match_date}T00:00:00+05:30`).getTime();
  if (!time || isNaN(midnight)) return null;
  return new Date(midnight + time.minutes * 60_000);
}

export function getCalendarEvent(match: CalendarMatch, siteOrigin: string): CalendarEvent | null {
  const start = getMatchStart(match);
  if (!start) return null;

  const isKnockout = match.match_type === "knockout";
  const round = isKnockout ? ROUND_TITLES[match.bracket_round ?? ""] : undefined;
  const minutes = isKnockout ? KNOCKOUT_MINUTES : LEAGUE_MINUTES;

  return {
    title: `EVL${round ? ` ${round}` : ""}: ${match.team_a?.name ?? "TBD"} vs ${match.team_b?.name ?? "TBD"}`,
    details: `Check for schedule changes: ${siteOrigin}/fixtures`,
    start,
    end: new Date(start.getTime() + minutes * 60_000),
  };
}

/** 2026-12-25T11:30:00.000Z -> 20261225T113000Z */
function toUtcStamp(date: Date) {
  return date.toISOString().replace(/[-:]|\.\d{3}/g, "");
}

export function getGoogleCalendarUrl(event: CalendarEvent) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${toUtcStamp(event.start)}/${toUtcStamp(event.end)}`,
    details: event.details,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

function escapeIcsText(text: string) {
  return text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
}

/** Calendar files allow at most 75 bytes per line; longer lines continue after a space. */
function foldIcsLine(line: string) {
  const encoder = new TextEncoder();
  let folded = "";
  let bytes = 0;
  for (const char of Array.from(line)) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      folded += "\r\n ";
      bytes = 1;
    }
    folded += char;
    bytes += size;
  }
  return folded;
}

export function toIcsFile(matchId: string, event: CalendarEvent) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Eternia Volleyball League//Fixtures//EN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${matchId}@evl`,
    `DTSTAMP:${toUtcStamp(new Date())}`,
    `DTSTART:${toUtcStamp(event.start)}`,
    `DTEND:${toUtcStamp(event.end)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(event.details)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .map((line) => `${foldIcsLine(line)}\r\n`)
    .join("");
}
