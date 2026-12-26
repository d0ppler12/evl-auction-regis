import Link from "next/link";
import type { MatchHistory, MatchPageTeam } from "@/lib/match-page";

export default function HeadToHeadSection({
  history,
  matchId,
  teamA,
  teamB,
}: {
  history: MatchHistory;
  matchId: string;
  teamA: MatchPageTeam;
  teamB: MatchPageTeam;
}) {
  const { meetings, lastSeason } = history;
  const teams = [teamA, teamB];
  const countWins = (team: MatchPageTeam) =>
    meetings.filter((meeting) => meeting.winnerId === team.id).length;
  const getRecord = (team: MatchPageTeam) => lastSeason?.records[team.id ?? ""];

  if (meetings.length === 0) {
    return (
      <>
        <p className="font-semibold text-slate-700">These teams have no past match on record.</p>
        {lastSeason && (
          <dl className="mt-4 grid grid-cols-2 gap-3">
            {teams.map((team) => (
              <div key={team.id} className="rounded-xl bg-amber-50 p-4 text-center">
                <dt className="text-sm font-bold leading-tight text-slate-700">
                  {team.name} in {lastSeason.name}
                </dt>
                <dd className="mt-1 text-xl font-black">
                  {getRecord(team)?.won ?? 0} won, {getRecord(team)?.lost ?? 0} lost
                </dd>
              </div>
            ))}
          </dl>
        )}
      </>
    );
  }

  return (
    <>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
        <p className="font-black uppercase leading-tight break-words min-w-0">{teamA.name}</p>
        <p className="whitespace-nowrap text-4xl font-black tabular-nums">
          {countWins(teamA)} - {countWins(teamB)}
        </p>
        <p className="font-black uppercase leading-tight break-words min-w-0">{teamB.name}</p>
      </div>
      <p className="mt-1 text-center text-sm font-semibold text-slate-600">Matches won</p>
      <ul className="mt-5 divide-y divide-amber-100 border-t border-amber-100">
        {meetings.map((meeting) => {
          const winner = meeting.winnerId === teamA.id ? teamA : teamB;
          const isThisMatch = meeting.id === matchId;
          const row = (
            <>
              <span className="min-w-0 font-semibold text-slate-600 first-letter:uppercase">
                {isThisMatch ? "This match" : meeting.label}
              </span>
              <span className="text-right font-bold text-slate-900">
                {winner.name} won {meeting.winnerSets}-{meeting.loserSets}
              </span>
            </>
          );
          const rowClass = "flex min-h-11 items-center justify-between gap-4 py-2";
          return (
            <li key={meeting.id}>
              {isThisMatch ? (
                <div className={rowClass}>{row}</div>
              ) : (
                <Link
                  href={`/match/${meeting.id}`}
                  prefetch={false}
                  className={`${rowClass} hover:bg-amber-50`}
                >
                  {row}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
