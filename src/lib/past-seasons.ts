import { eq } from "drizzle-orm";
import { db, seasonArchives } from "@/db";
import { parseMatchTime } from "@/lib/format-datetime";
import { cachePastSeasons } from "@/lib/public-cache";
import type { PointLog } from "@/lib/point-log";
import type { SetScore } from "@/lib/set-scores";

export type PastSeasonTeam = {
  id: string | null;
  name: string;
  logo_url: string | null;
};

export type PastSeasonMatch = {
  id: string;
  /** Calendar date in India, as YYYY-MM-DD. */
  date: string | null;
  time: string | null;
  status: string;
  match_type: string | null;
  bracket_round: string | null;
  team_a: PastSeasonTeam | null;
  team_b: PastSeasonTeam | null;
  sets_team_a: number;
  sets_team_b: number;
  set_scores: SetScore[];
  venue: string | null;
  point_log: PointLog;
  video_url: string | null;
};

export type PastSeasonSection = {
  title: string;
  matches: PastSeasonMatch[];
};

export type PastSeason = {
  name: string;
  winner: PastSeasonTeam;
  runnerUp: PastSeasonTeam;
  matchCount: number;
  sections: PastSeasonSection[];
};

/** The parts of a `matches_snapshot` entry this page reads. */
type SnapshotMatch = {
  id: string;
  match_date: string | null;
  match_time: string | null;
  status: string | null;
  match_type: string | null;
  bracket_round: string | null;
  sets_team_a: number | null;
  sets_team_b: number | null;
  /** Missing from seasons archived before set scores were saved. */
  set_scores?: SetScore[] | null;
  venue?: string | null;
  point_log?: PointLog | null;
  video_url?: string | null;
  team_a: PastSeasonTeam | null;
  team_b: PastSeasonTeam | null;
};

const KNOCKOUT_ROUNDS = [
  { key: "final", title: "Final" },
  { key: "semi_final", title: "Semi finals" },
  { key: "quarter_final", title: "Quarter finals" },
];

export function getSeasonSlug(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Archives hold either a plain date or a UTC timestamp of midnight in India. */
function toIndianDate(value: string | null) {
  if (!value || /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function toTeam(team: PastSeasonTeam | null): PastSeasonTeam | null {
  return team && { id: team.id ?? null, name: team.name, logo_url: team.logo_url };
}

function toSections(snapshot: SnapshotMatch[]): PastSeasonSection[] {
  const sorted = snapshot
    .map((match) => ({
      match,
      date: toIndianDate(match.match_date),
      time: parseMatchTime(match.match_time),
    }))
    .sort(
      (a, b) =>
        (a.date ?? "9999").localeCompare(b.date ?? "9999") ||
        (a.time?.minutes ?? 1440) - (b.time?.minutes ?? 1440)
    );

  const sections = new Map<string, PastSeasonMatch[]>(
    [...KNOCKOUT_ROUNDS.map((round) => round.title), "Other knockout matches", "League matches"].map(
      (title) => [title, []]
    )
  );

  for (const { match, date, time } of sorted) {
    const title =
      match.match_type === "knockout"
        ? KNOCKOUT_ROUNDS.find((round) => round.key === match.bracket_round)?.title ??
          "Other knockout matches"
        : "League matches";

    sections.get(title)?.push({
      id: match.id,
      date,
      time: time?.label ?? (match.match_time?.trim() || null),
      status: match.status ?? "scheduled",
      match_type: match.match_type,
      bracket_round: match.bracket_round,
      team_a: toTeam(match.team_a),
      team_b: toTeam(match.team_b),
      sets_team_a: match.sets_team_a ?? 0,
      sets_team_b: match.sets_team_b ?? 0,
      set_scores: match.set_scores ?? [],
      venue: match.venue ?? null,
      point_log: match.point_log ?? [],
      video_url: match.video_url ?? null,
    });
  }

  return Array.from(sections, ([title, matches]) => ({ title, matches })).filter(
    (section) => section.matches.length > 0
  );
}

/** Archived season names, newest season first. */
export const loadPastSeasonNames = cachePastSeasons("past-season-names", async () => {
  const rows = await db.select({ name: seasonArchives.season_name }).from(seasonArchives);
  return rows
    .map((row) => row.name)
    .sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
});

export const loadPastSeason = cachePastSeasons(
  "past-season",
  async (name: string): Promise<PastSeason | null> => {
    const [row] = await db
      .select({
        name: seasonArchives.season_name,
        winner_id: seasonArchives.winner_team_id,
        winner_name: seasonArchives.winner_team_name,
        winner_logo: seasonArchives.winner_team_logo,
        runner_up_id: seasonArchives.runner_up_team_id,
        runner_up_name: seasonArchives.runner_up_team_name,
        runner_up_logo: seasonArchives.runner_up_team_logo,
        matches: seasonArchives.matches_snapshot,
      })
      .from(seasonArchives)
      .where(eq(seasonArchives.season_name, name));
    if (!row) return null;

    const matches = (row.matches ?? []) as SnapshotMatch[];
    return {
      name: row.name,
      winner: { id: row.winner_id, name: row.winner_name, logo_url: row.winner_logo },
      runnerUp: { id: row.runner_up_id, name: row.runner_up_name, logo_url: row.runner_up_logo },
      matchCount: matches.length,
      sections: toSections(matches),
    };
  }
);

/** One team's matches in an archived season, oldest first. Defaults to the newest season. */
export async function loadTeamPastMatches(teamId: string, seasonName?: string) {
  const name = seasonName ?? (await loadPastSeasonNames())[0];
  const season = name ? await loadPastSeason(name) : null;
  if (!season) return [];

  const startMinutes = (match: PastSeasonMatch) => parseMatchTime(match.time)?.minutes ?? 1440;
  return season.sections
    .flatMap((section) => section.matches)
    .filter((match) => match.team_a?.id === teamId || match.team_b?.id === teamId)
    .sort(
      (a, b) =>
        (a.date ?? "9999").localeCompare(b.date ?? "9999") || startMinutes(a) - startMinutes(b)
    );
}
