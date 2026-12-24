import { eq } from "drizzle-orm";
import { db, seasonArchives } from "@/db";
import { cachePastSeasons } from "@/lib/public-cache";

export type PastSeasonTeam = {
  name: string;
  logo_url: string | null;
};

export type PastSeasonMatch = {
  id: string;
  /** Calendar date in India, as YYYY-MM-DD. */
  date: string | null;
  time: string | null;
  status: string;
  team_a: PastSeasonTeam | null;
  team_b: PastSeasonTeam | null;
  sets_team_a: number;
  sets_team_b: number;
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

/** Reads times typed as "01:00 PM", "9.15 PM" or "05:30", where no suffix means evening. */
function parseTime(value: string | null) {
  const match = value?.trim().match(/^(\d{1,2})[:.](\d{2})\s*(am|pm)?$/i);
  if (!match) return null;
  const hours = Number(match[1]);
  const suffix = match[3]?.toLowerCase() ?? (hours === 0 ? "am" : "pm");
  const hour12 = hours % 12 || 12;
  return {
    minutes: ((hours % 12) + (suffix === "pm" ? 12 : 0)) * 60 + Number(match[2]),
    label: `${hour12}:${match[2]} ${suffix.toUpperCase()}`,
  };
}

function toSections(snapshot: SnapshotMatch[]): PastSeasonSection[] {
  const sorted = snapshot
    .map((match) => ({
      match,
      date: toIndianDate(match.match_date),
      time: parseTime(match.match_time),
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
      team_a: match.team_a && { name: match.team_a.name, logo_url: match.team_a.logo_url },
      team_b: match.team_b && { name: match.team_b.name, logo_url: match.team_b.logo_url },
      sets_team_a: match.sets_team_a ?? 0,
      sets_team_b: match.sets_team_b ?? 0,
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
        winner_name: seasonArchives.winner_team_name,
        winner_logo: seasonArchives.winner_team_logo,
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
      winner: { name: row.winner_name, logo_url: row.winner_logo },
      runnerUp: { name: row.runner_up_name, logo_url: row.runner_up_logo },
      matchCount: matches.length,
      sections: toSections(matches),
    };
  }
);
