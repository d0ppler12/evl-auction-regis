import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Medal, Trophy } from "lucide-react";
import { formatSetScores } from "@/lib/set-scores";
import ShareResultButton from "@/components/fixtures/ShareResultButton";
import Navbar from "@/components/navbar";
import { formatDate } from "@/lib/format-datetime";
import {
  getSeasonSlug,
  loadPastSeason,
  loadPastSeasonNames,
  type PastSeasonMatch,
  type PastSeasonTeam,
} from "@/lib/past-seasons";

// Built on the first visit and then served from Vercel's cache, so visits don't reach Neon.
export const dynamic = "force-static";

export function generateStaticParams() {
  return [];
}

export const metadata: Metadata = {
  title: "Past Seasons | Eternia Volleyball League",
  description: "Winners, runners-up and match results from past EVL seasons.",
};

function TeamLogo({
  team,
  className,
}: {
  team: PastSeasonTeam | null;
  className: string;
}) {
  return (
    <div
      className={`relative shrink-0 overflow-hidden border border-amber-200 bg-amber-50 flex items-center justify-center font-black text-orange-700 ${className}`}
    >
      {team?.logo_url ? (
        <Image src={team.logo_url} alt="" fill className="object-cover" sizes="112px" />
      ) : (
        team?.name.charAt(0) ?? "?"
      )}
    </div>
  );
}

function PodiumCard({ team, isWinner }: { team: PastSeasonTeam; isWinner: boolean }) {
  const Icon = isWinner ? Trophy : Medal;
  return (
    <div
      className={`rounded-3xl border-2 p-4 sm:p-8 flex flex-col items-center text-center gap-3 sm:gap-4 ${
        isWinner
          ? "border-amber-400 bg-gradient-to-b from-amber-100 to-white shadow-lg shadow-amber-400/20"
          : "border-slate-200 bg-white shadow-sm"
      }`}
    >
      <p
        className={`flex items-center gap-1.5 text-xs sm:text-sm font-black uppercase tracking-wider ${
          isWinner ? "text-orange-700" : "text-slate-600"
        }`}
      >
        <Icon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
        {isWinner ? "Winners" : "Runners-up"}
      </p>
      <TeamLogo team={team} className="w-20 h-20 sm:w-28 sm:h-28 rounded-2xl text-4xl" />
      <h2 className="text-lg sm:text-3xl font-black text-slate-900 leading-tight break-words max-w-full">
        {team.name}
      </h2>
    </div>
  );
}

function MatchTeam({ team, won }: { team: PastSeasonTeam | null; won: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1.5 text-center min-w-0">
      <TeamLogo team={team} className="w-11 h-11 rounded-xl" />
      <span
        className={`text-xs sm:text-sm leading-tight break-words max-w-full ${
          won ? "font-black text-slate-900" : "font-semibold text-slate-600"
        }`}
      >
        {team?.name ?? "TBD"}
      </span>
    </div>
  );
}

function MatchCard({ match, seasonName }: { match: PastSeasonMatch; seasonName: string }) {
  const isCompleted = match.status === "completed";
  const aWon = isCompleted && match.sets_team_a > match.sets_team_b;
  const bWon = isCompleted && match.sets_team_b > match.sets_team_a;

  return (
    <li className="bg-white border border-amber-200/80 rounded-2xl p-4 shadow-sm">
      <p className="text-xs font-semibold text-slate-600 text-center mb-3">
        {formatDate(match.date)}
        {match.time && ` · ${match.time}`}
      </p>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <MatchTeam team={match.team_a} won={aWon} />
        {isCompleted ? (
          <p className="px-2 text-2xl font-black font-mono tabular-nums whitespace-nowrap">
            <span className={aWon ? "text-emerald-600" : "text-slate-500"}>
              {match.sets_team_a}
            </span>
            <span className="text-slate-300"> - </span>
            <span className={bWon ? "text-emerald-600" : "text-slate-500"}>
              {match.sets_team_b}
            </span>
          </p>
        ) : (
          <p className="px-2 text-xs font-bold text-slate-500">No result</p>
        )}
        <MatchTeam team={match.team_b} won={bWon} />
      </div>
      {isCompleted && match.set_scores.length > 0 && (
        <p className="mt-3 text-center text-xs font-bold font-mono tabular-nums text-slate-600">
          {formatSetScores(match.set_scores)}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <Link
          href={`/match/${match.id}`}
          prefetch={false}
          className="min-h-11 flex-1 flex items-center justify-center rounded-xl bg-slate-900 hover:bg-slate-800 text-sm font-bold text-white transition-colors"
        >
          View match
        </Link>
        {isCompleted && (
          <ShareResultButton match={match} seasonLabel={seasonName} className="flex-1" />
        )}
      </div>
    </li>
  );
}

export default async function PastSeasonsPage({
  params,
}: {
  params: { season?: string[] };
}) {
  const names = await loadPastSeasonNames();
  const slug = params.season?.join("/");
  const selected = slug ? names.find((name) => getSeasonSlug(name) === slug) : names[0];
  if (slug && !selected) notFound();
  const season = selected ? await loadPastSeason(selected) : null;

  return (
    <div className="min-h-screen pb-24 font-sans selection:bg-amber-300 bg-[#FFFBF5] text-slate-900">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 pt-8 sm:pt-12 space-y-8 sm:space-y-10">
        <h1 className="text-center text-4xl md:text-5xl font-black uppercase tracking-tight italic">
          Past{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 pr-1">
            Seasons
          </span>
        </h1>

        {!season ? (
          <p className="p-12 text-center border border-amber-200 border-dashed rounded-3xl text-slate-600 font-bold bg-white">
            No past seasons yet. A season appears here once it is finished.
          </p>
        ) : (
          <>
            <nav aria-label="Choose a season" className="flex flex-wrap justify-center gap-2">
              {names.map((name) => (
                <Link
                  key={name}
                  href={`/past-seasons/${getSeasonSlug(name)}`}
                  prefetch={false}
                  scroll={false}
                  aria-current={name === selected ? "page" : undefined}
                  className={`px-5 py-2.5 rounded-full border text-sm font-black transition-colors ${
                    name === selected
                      ? "bg-amber-400 border-amber-500 text-slate-950"
                      : "bg-white border-amber-200 text-slate-700 hover:border-orange-400 hover:text-orange-700"
                  }`}
                >
                  {name}
                </Link>
              ))}
            </nav>

            <section
              aria-label={`${season.name} winners and runners-up`}
              className="grid grid-cols-2 gap-3 sm:gap-6 max-w-3xl mx-auto"
            >
              <PodiumCard team={season.winner} isWinner />
              <PodiumCard team={season.runnerUp} isWinner={false} />
            </section>

            {season.matchCount === 0 && (
              <p className="p-12 text-center border border-amber-200 border-dashed rounded-3xl text-slate-600 font-bold bg-white">
                No match results were saved for {season.name}.
              </p>
            )}

            {season.sections.map((section) => (
              <section key={section.title} className="space-y-4">
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                  {section.title}
                  {section.matches.length > 1 && (
                    <span className="ml-2 text-base font-bold text-slate-500">
                      {section.matches.length}
                    </span>
                  )}
                </h2>
                <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                  {section.matches.map((match) => (
                    <MatchCard key={match.id} match={match} seasonName={season.name} />
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </main>
    </div>
  );
}
