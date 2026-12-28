import { loadFixtures, loadMatchExtras } from "@/lib/fixtures";
import { formatRound, getSeasonRecord, loadMeetings } from "@/lib/head-to-head";
import { loadPastSeason, loadPastSeasonNames } from "@/lib/past-seasons";
import type { PointLog } from "@/lib/point-log";
import type { SetScore } from "@/lib/set-scores";

export type MatchPageTeam = { id: string | null; name: string; logo_url: string | null };

export type MatchPageMatch = {
  id: string;
  /** Null for the season being played now. */
  season: string | null;
  /** YYYY-MM-DD */
  match_date: string | null;
  match_time: string | null;
  venue: string | null;
  status: string | null;
  match_type: string | null;
  bracket_round: string | null;
  team_a: MatchPageTeam | null;
  team_b: MatchPageTeam | null;
  sets_team_a: number | null;
  sets_team_b: number | null;
  set_scores: SetScore[];
  current_set: number | null;
  points_team_a: number | null;
  points_team_b: number | null;
  point_log: PointLog;
  /** Where to watch the match on YouTube, in order: more than one when the stream restarted. */
  video_urls: string[];
};

const MATCH_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Finds a match of this season or an archived one, reading only cached data. */
export async function loadMatch(id: string): Promise<MatchPageMatch | null> {
  if (!MATCH_ID.test(id)) return null;

  const current = (await loadFixtures()).find((match) => match.id === id);
  if (current) {
    const { team_a_id, team_b_id, ...match } = current;
    return { ...match, ...(await loadMatchExtras(id)), season: null };
  }

  const seasons = await Promise.all(
    (await loadPastSeasonNames()).map((name) => loadPastSeason(name))
  );
  for (const season of seasons) {
    const match = season?.sections
      .flatMap((section) => section.matches)
      .find((match) => match.id === id);
    if (season && match) {
      const { date, time, ...rest } = match;
      return {
        ...rest,
        season: season.name,
        match_date: date,
        match_time: time,
        current_set: null,
        points_team_a: 0,
        points_team_b: 0,
      };
    }
  }
  return null;
}

export type MatchHistory = {
  /** Newest first. */
  meetings: {
    id: string;
    label: string;
    winnerId: string;
    winnerSets: number;
    loserSets: number;
  }[];
  /** Newest archived season, for teams that have not met. Records are by team id. */
  lastSeason: { name: string; records: Record<string, { won: number; lost: number }> } | null;
};

/** Results are kept by team id, because the toss can swap Team A and Team B. */
export async function loadMatchHistory(match: MatchPageMatch): Promise<MatchHistory | null> {
  const teamA = match.team_a?.id;
  const teamB = match.team_b?.id;
  if (!teamA || !teamB) return null;

  const { meetings, pastSeasons } = await loadMeetings(teamA, teamB);
  const newest = pastSeasons[0];
  return {
    meetings: meetings
      .map(({ match, season, winnerId }) => ({
        id: match.id,
        label: [season, formatRound(match.bracket_round)].filter(Boolean).join(" "),
        winnerId,
        winnerSets: Math.max(match.sets_team_a ?? 0, match.sets_team_b ?? 0),
        loserSets: Math.min(match.sets_team_a ?? 0, match.sets_team_b ?? 0),
      }))
      .reverse(),
    lastSeason: newest
      ? {
          name: newest.name,
          records: {
            [teamA]: getSeasonRecord(newest.matches, teamA),
            [teamB]: getSeasonRecord(newest.matches, teamB),
          },
        }
      : null,
  };
}

/** "League match", "Semi final", with the season's name in front once it is archived. */
export function getMatchLabel(match: MatchPageMatch) {
  const round =
    match.match_type === "knockout"
      ? formatRound(match.bracket_round) ?? "Knockout match"
      : "League match";
  return match.season ? `${match.season} · ${round}` : round;
}
