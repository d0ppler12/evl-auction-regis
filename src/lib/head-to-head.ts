import { loadFixtures } from "@/lib/fixtures";
import { loadPastSeason, loadPastSeasonNames } from "@/lib/past-seasons";

type Side = "a" | "b";
type SeasonRecord = { won: number; lost: number };

export type HeadToHead = {
  /** Matches each team has won against the other, across all saved seasons. */
  wins: Record<Side, number>;
  lastMeeting: { label: string; winner: Side; winnerSets: number; loserSets: number } | null;
  /** Newest archived season, for teams that have not met. */
  lastSeason: { name: string; a: SeasonRecord; b: SeasonRecord } | null;
};

type PlayedMatch = {
  id: string;
  status: string | null;
  match_type: string | null;
  bracket_round: string | null;
  team_a: { id: string | null } | null;
  team_b: { id: string | null } | null;
  sets_team_a: number | null;
  sets_team_b: number | null;
};

const ROUND_NAMES: Record<string, string> = {
  final: "Final",
  semi_final: "Semi final",
  quarter_final: "Quarter final",
};

/** "Semi final", or null for league matches. */
export function formatRound(round: string | null) {
  return (round && ROUND_NAMES[round]) || null;
}

function getWinnerId(match: PlayedMatch) {
  const setsA = match.sets_team_a ?? 0;
  const setsB = match.sets_team_b ?? 0;
  if (match.status !== "completed" || setsA === setsB) return null;
  return (setsA > setsB ? match.team_a : match.team_b)?.id ?? null;
}

function hasTeam(match: PlayedMatch, teamId: string) {
  return match.team_a?.id === teamId || match.team_b?.id === teamId;
}

export function getSeasonRecord(matches: PlayedMatch[], teamId: string): SeasonRecord {
  const winners = matches.filter((match) => hasTeam(match, teamId)).map(getWinnerId);
  const won = winners.filter((id) => id === teamId).length;
  return { won, lost: winners.filter((id) => id !== null).length - won };
}

/** Knockout matches are played after league matches on the same day. */
function byDateThenRound(
  x: { date: string | null; match_type: string | null },
  y: { date: string | null; match_type: string | null }
) {
  return (
    (x.date ?? "").localeCompare(y.date ?? "") ||
    Number(x.match_type === "knockout") - Number(y.match_type === "knockout")
  );
}

/**
 * Finished matches between two teams, oldest first, and the archived seasons, newest first.
 * Reads only cached season data, so it does not add database queries of its own.
 */
export async function loadMeetings(teamA: string, teamB: string) {
  const [fixtures, seasonNames] = await Promise.all([loadFixtures(), loadPastSeasonNames()]);
  const pastSeasons = (await Promise.all(seasonNames.map((name) => loadPastSeason(name)))).flatMap(
    (season) =>
      season
        ? [{ name: season.name, matches: season.sections.flatMap((section) => section.matches) }]
        : []
  );

  // Oldest season first, then the season being played now.
  const meetings = [
    ...[...pastSeasons]
      .reverse()
      .flatMap(({ name, matches }) =>
        [...matches].sort(byDateThenRound).map((match) => ({ match, season: name }))
      ),
    ...fixtures
      .map((match) => ({ ...match, date: match.match_date }))
      .sort(byDateThenRound)
      .map((match) => ({ match, season: "this season" })),
  ].flatMap(({ match, season }) => {
    const winnerId = getWinnerId(match);
    return winnerId && hasTeam(match, teamA) && hasTeam(match, teamB)
      ? [{ match: match as PlayedMatch, season, winnerId }]
      : [];
  });

  return { meetings, pastSeasons };
}

export async function loadHeadToHead(teamA: string, teamB: string): Promise<HeadToHead> {
  const { meetings, pastSeasons } = await loadMeetings(teamA, teamB);

  const last = meetings[meetings.length - 1];
  const round = last && formatRound(last.match.bracket_round);
  const newest = pastSeasons[0];
  const winsA = meetings.filter(({ winnerId }) => winnerId === teamA).length;

  return {
    wins: { a: winsA, b: meetings.length - winsA },
    lastMeeting: last
      ? {
          label: round ? `${last.season} ${round}` : last.season,
          winner: last.winnerId === teamA ? "a" : "b",
          winnerSets: Math.max(last.match.sets_team_a ?? 0, last.match.sets_team_b ?? 0),
          loserSets: Math.min(last.match.sets_team_a ?? 0, last.match.sets_team_b ?? 0),
        }
      : null,
    lastSeason: newest
      ? {
          name: newest.name,
          a: getSeasonRecord(newest.matches, teamA),
          b: getSeasonRecord(newest.matches, teamB),
        }
      : null,
  };
}
