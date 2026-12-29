import type { ReactNode } from "react";
import Link from "next/link";
import { Calendar, ChevronRight, Clock } from "lucide-react";
import { formatDate, formatTime } from "@/lib/format-datetime";
import { formatSetScores, type SetScore } from "@/lib/set-scores";

type MatchTeam = { id: string | null; name: string; logo_url: string | null };

export type TeamMatch = {
  id: string;
  match_date: string | null;
  match_time: string | null;
  match_type: string | null;
  bracket_round: string | null;
  status: string | null;
  sets_team_a: number | null;
  sets_team_b: number | null;
  set_scores?: SetScore[] | null;
  team_a: MatchTeam | null;
  team_b: MatchTeam | null;
};

function TeamLogo({ team }: { team: MatchTeam | null }) {
  if (!team?.logo_url) return null;
  return <img src={team.logo_url} alt="" className="w-6 h-6 object-contain shrink-0" />;
}

function StatusBadge({ match, isTeamA }: { match: TeamMatch; isTeamA: boolean }) {
  const base =
    "self-end sm:self-auto shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border";
  if (match.status === "live") {
    return <span className={`${base} bg-red-600 border-red-600 text-white`}>Live</span>;
  }
  if (match.status !== "completed") return null;

  const setsA = match.sets_team_a ?? 0;
  const setsB = match.sets_team_b ?? 0;
  const won = isTeamA ? setsA > setsB : setsB > setsA;
  return (
    <span
      className={`${base} ${
        won
          ? "bg-emerald-100 text-emerald-700 border-emerald-200"
          : "bg-rose-100 text-rose-700 border-rose-200"
      }`}
    >
      {won ? "Won" : "Lost"}
    </span>
  );
}

/** One match on a player's profile, seen from the side of `teamId`. It opens the match's page. */
export default function TeamMatchRow({
  match,
  teamId,
  children,
}: {
  match: TeamMatch;
  teamId: string;
  children?: ReactNode;
}) {
  const isTeamA = match.team_a?.id === teamId;
  const hasScore = match.status === "completed" || match.status === "live";
  const nameClass = (isOwnTeam: boolean) =>
    `text-xs sm:text-sm font-black uppercase truncate ${
      isOwnTeam ? "text-orange-700" : "text-slate-700"
    }`;

  return (
    <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-50/40 hover:bg-amber-50/80 border border-amber-200/70 transition-colors">
      <Link href={`/match/${match.id}`} prefetch={false} className="block">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500 shrink-0">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-orange-600" />
              {formatDate(match.match_date)}
            </span>
            {match.match_time && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-500" />
                {formatTime(match.match_time)}
              </span>
            )}
            {match.match_type && match.match_type !== "league" && (
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-black uppercase">
                {(match.bracket_round || match.match_type).replace("_", " ")}
              </span>
            )}
          </div>

          <div className="flex items-center justify-between sm:justify-center gap-3 flex-1 min-w-0">
            <div className="flex items-center gap-2 min-w-0 flex-1 justify-end">
              <span className={nameClass(isTeamA)}>{match.team_a?.name || "TBD"}</span>
              <TeamLogo team={match.team_a} />
            </div>
            <div className="px-3 py-1 rounded-xl bg-white border border-amber-200 font-mono font-black text-sm text-slate-900 shrink-0 shadow-xs">
              {hasScore ? `${match.sets_team_a ?? 0} - ${match.sets_team_b ?? 0}` : "VS"}
            </div>
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <TeamLogo team={match.team_b} />
              <span className={nameClass(!isTeamA)}>{match.team_b?.name || "TBD"}</span>
            </div>
          </div>

          <StatusBadge match={match} isTeamA={isTeamA} />
        </div>
        {hasScore && Boolean(match.set_scores?.length) && (
          <p className="mt-2 text-center text-xs font-bold font-mono tabular-nums text-slate-600">
            {formatSetScores(match.set_scores)}
          </p>
        )}
        <span className="mt-2 flex items-center justify-center gap-0.5 text-xs font-bold text-orange-700">
          View match <ChevronRight className="w-3.5 h-3.5" />
        </span>
      </Link>
      {children}
    </div>
  );
}
