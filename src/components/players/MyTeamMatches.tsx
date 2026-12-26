"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import AddToCalendarLink from "@/components/fixtures/AddToCalendarLink";
import ShareResultButton from "@/components/fixtures/ShareResultButton";
import TeamMatchRow, { type TeamMatch } from "@/components/players/TeamMatchRow";
import { fetchCached, getCachedData } from "@/lib/client-cache";
import { parseMatchTime } from "@/lib/format-datetime";
import { getScorePollDelay, usePolling } from "@/lib/use-polling";

const FIXTURES_URL = "/api/public/fixtures";
const COLLAPSED_COUNT = 3;

type Team = { id: string; name: string };

const startMinutes = (match: TeamMatch) => parseMatchTime(match.match_time)?.minutes ?? 1440;

/** The team's matches from oldest to newest; matches without a date or time go last. */
function getTeamMatches(fixtures: TeamMatch[], teamId: string) {
  return fixtures
    .filter((m) => m.team_a?.id === teamId || m.team_b?.id === teamId)
    .sort(
      (a, b) =>
        (a.match_date ?? "9999").localeCompare(b.match_date ?? "9999") ||
        startMinutes(a) - startMinutes(b)
    );
}

function Message({ children }: { children: ReactNode }) {
  return (
    <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-sm font-medium text-slate-600">
      {children}
    </div>
  );
}

function MatchList({
  title,
  matches,
  teamId,
}: {
  title: string;
  matches: TeamMatch[];
  teamId: string;
}) {
  const [showAll, setShowAll] = useState(false);
  if (matches.length === 0) return null;

  return (
    <div>
      <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-500 mb-3">
        {title} ({matches.length})
      </h4>
      <div className="space-y-2.5">
        {(showAll ? matches : matches.slice(0, COLLAPSED_COUNT)).map((match) => (
          <TeamMatchRow key={match.id} match={match} teamId={teamId}>
            {match.status === "scheduled" && <AddToCalendarLink match={match} className="mt-5" />}
            {match.status === "completed" && (
              <ShareResultButton match={{ ...match, date: match.match_date }} className="mt-3 w-full" />
            )}
          </TeamMatchRow>
        ))}
      </div>
      {matches.length > COLLAPSED_COUNT && (
        <button
          type="button"
          onClick={() => setShowAll(!showAll)}
          className="mt-3 w-full min-h-11 text-xs font-black uppercase tracking-wider text-orange-700 hover:text-orange-900"
        >
          {showAll ? "Show less" : `Show all ${matches.length}`}
        </button>
      )}
    </div>
  );
}

function TeamMatches({ team }: { team: Team }) {
  // Shares the Fixtures page's cached response, so a profile visit adds no database query.
  const [fixtures, setFixtures] = useState(() => getCachedData<TeamMatch[]>(FIXTURES_URL));
  const [failed, setFailed] = useState(false);

  const load = useCallback((staleTimeMs: number) => {
    fetchCached<TeamMatch[]>(FIXTURES_URL, { staleTimeMs })
      .then((data) => {
        setFixtures(data);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => load(15_000), [load]);

  const matches = useMemo(() => getTeamMatches(fixtures ?? [], team.id), [fixtures, team.id]);
  const live = matches.filter((m) => m.status === "live");
  const completed = matches.filter((m) => m.status === "completed").reverse();
  const upcoming = matches.filter((m) => m.status !== "live" && m.status !== "completed");

  usePolling(() => load(5_000), getScorePollDelay(matches, live.length > 0));

  if (!fixtures) {
    return (
      <Message>
        {failed ? "Couldn't load your matches. Please refresh the page." : "Loading matches..."}
      </Message>
    );
  }
  if (matches.length === 0) {
    return <Message>No matches are scheduled for {team.name} yet.</Message>;
  }
  return (
    <div className="space-y-6">
      <MatchList title="Live now" matches={live} teamId={team.id} />
      <MatchList title="Upcoming" matches={upcoming} teamId={team.id} />
      <MatchList title="Results" matches={completed} teamId={team.id} />
    </div>
  );
}

/** This season's matches for the player's team, or a note while they have no team. */
export default function MyTeamMatches({ team }: { team: Team | null }) {
  return (
    <section className="rounded-3xl p-6 lg:p-8 bg-white border border-amber-200/80 shadow-[0_12px_32px_-12px_rgba(234,88,12,0.12)]">
      <div className="flex items-center justify-between gap-3 mb-5">
        <h3 className="text-xs font-black text-slate-500 tracking-widest uppercase flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-orange-600" /> My Team&apos;s Matches
        </h3>
        <Link
          href="/fixtures"
          className="shrink-0 text-xs font-bold text-orange-600 hover:text-orange-800 underline"
        >
          All fixtures
        </Link>
      </div>
      {team ? (
        <TeamMatches key={team.id} team={team} />
      ) : (
        <Message>You&apos;re not in a team yet. When a team picks you, its matches show here.</Message>
      )}
    </section>
  );
}
