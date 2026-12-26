"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft } from "lucide-react";
import AddToCalendarLink from "@/components/fixtures/AddToCalendarLink";
import ShareResultButton from "@/components/fixtures/ShareResultButton";
import LiveStream from "@/components/home/LiveStream";
import HeadToHeadSection from "@/components/match/HeadToHeadSection";
import PointChart from "@/components/match/PointChart";
import ShareMatchButton from "@/components/match/ShareMatchButton";
import { formatDate, formatTime } from "@/lib/format-datetime";
import type { MatchHistory, MatchPageMatch, MatchPageTeam } from "@/lib/match-page";
import { getLoggedSets } from "@/lib/point-log";
import { getScorePollDelay, usePolling } from "@/lib/use-polling";
import { parseYouTubeUrl } from "@/lib/youtube";

function TeamBadge({ team, isWinner }: { team: MatchPageTeam | null; isWinner: boolean }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-3 text-center">
      <div
        className={`relative flex h-20 w-20 sm:h-32 sm:w-32 items-center justify-center overflow-hidden rounded-2xl bg-white border-2 text-4xl font-black text-orange-700 ${
          isWinner ? "border-emerald-500" : "border-amber-200"
        }`}
      >
        {team?.logo_url ? (
          <Image src={team.logo_url} alt="" fill className="object-cover" sizes="128px" />
        ) : (
          team?.name.charAt(0) ?? "?"
        )}
      </div>
      <span className="max-w-full break-words text-base sm:text-2xl font-black uppercase leading-tight">
        {team?.name ?? "TBD"}
      </span>
      {isWinner && (
        <span className="rounded-lg bg-emerald-100 px-2.5 py-0.5 text-sm font-black text-emerald-800">
          Winner
        </span>
      )}
    </div>
  );
}

function BigScore({ a, b }: { a: number | null; b: number | null }) {
  return (
    <p className="whitespace-nowrap text-5xl sm:text-8xl font-black leading-none tabular-nums">
      {a ?? 0}
      <span className="text-slate-300"> - </span>
      {b ?? 0}
    </p>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="bg-white border border-amber-200/80 rounded-2xl p-5 sm:p-7 shadow-sm">
      <h2 className="mb-4 text-xl font-black uppercase italic">{title}</h2>
      {children}
    </section>
  );
}

function SetTable({ match }: { match: MatchPageMatch }) {
  const isLive = match.status === "live";
  const sets = [
    ...match.set_scores,
    ...(isLive ? [{ a: match.points_team_a ?? 0, b: match.points_team_b ?? 0 }] : []),
  ];

  return (
    <div className="mt-7 overflow-x-auto">
      <table className="mx-auto w-full max-w-xl text-center tabular-nums">
        <thead className="text-sm text-slate-600">
          <tr>
            <th className="text-left font-bold">Team</th>
            {sets.map((_, index) => (
              <th key={index} className="px-2 font-bold whitespace-nowrap">
                {isLive && index === sets.length - 1 ? `Set ${index + 1}, live` : `Set ${index + 1}`}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(["a", "b"] as const).map((side) => (
            <tr key={side} className="border-t border-amber-100">
              <th className="py-2.5 pr-2 text-left font-black leading-tight">
                {(side === "a" ? match.team_a : match.team_b)?.name ?? "TBD"}
              </th>
              {sets.map((set, index) => {
                const isRunning = isLive && index === sets.length - 1;
                const won = !isRunning && set[side] > set[side === "a" ? "b" : "a"];
                return (
                  <td
                    key={index}
                    className={`px-2 text-xl ${won ? "font-black text-emerald-700" : "font-semibold text-slate-700"}`}
                  >
                    {set[side]}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Recording({ url }: { url: string }) {
  const video = parseYouTubeUrl(url);
  if (!video) return null;
  return (
    <Section title="Watch the match">
      <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-950">
        <iframe
          loading="lazy"
          src={`https://www.youtube.com/embed/${video.id}?start=${video.start}&playsinline=1&rel=0`}
          title="Match recording"
          className="absolute inset-0 h-full w-full border-0"
          allow="encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    </Section>
  );
}

export default function MatchView({
  initialMatch,
  label,
  history,
}: {
  initialMatch: MatchPageMatch;
  label: string;
  history: MatchHistory | null;
}) {
  const [match, setMatch] = useState(initialMatch);
  const [watchedLive, setWatchedLive] = useState(match.status === "live");
  if (match.status === "live" && !watchedLive) setWatchedLive(true);

  const { id, team_a: teamA, team_b: teamB } = match;
  const isLive = match.status === "live";
  const isCompleted = match.status === "completed";

  const lastRequest = useRef(0);
  const refresh = () => {
    if (match.season) return; // archived matches never change
    const request = ++lastRequest.current;
    fetch(`/api/public/fixtures/${id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((latest: MatchPageMatch | null) => {
        if (latest && request === lastRequest.current) setMatch(latest);
      })
      .catch((err) => console.error("Failed to refresh the match:", err));
  };
  usePolling(refresh, getScorePollDelay([match], isLive));

  // The browser can reopen this page from its own copy, so check a match that isn't over.
  useEffect(() => {
    if (!isCompleted) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setsA = match.sets_team_a ?? 0;
  const setsB = match.sets_team_b ?? 0;
  const loggedSets = getLoggedSets(match);
  const title = `${teamA?.name ?? "TBD"} vs ${teamB?.name ?? "TBD"}`;

  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 pt-5 sm:pt-8">
      <Link
        href={match.season ? "/past-seasons" : "/fixtures"}
        prefetch={false}
        className="inline-flex min-h-11 items-center gap-1 font-bold text-orange-700 hover:text-orange-800"
      >
        <ChevronLeft className="h-5 w-5" /> {match.season ? "Past seasons" : "All fixtures"}
      </Link>

      <section className="bg-white border border-amber-200/80 rounded-3xl p-5 sm:p-9 shadow-[0_12px_32px_-12px_rgba(234,88,12,0.18)]">
        <h1 className="sr-only">{title}</h1>
        <p className="text-center text-sm sm:text-base font-bold text-slate-600">
          {label}
          <br />
          {formatDate(match.match_date)}, {formatTime(match.match_time)}
          {match.venue && ` · ${match.venue}`}
        </p>

        <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-start gap-2 sm:gap-6">
          <TeamBadge team={teamA} isWinner={isCompleted && setsA > setsB} />
          <div className="flex min-h-20 sm:min-h-32 flex-col items-center justify-center gap-2 text-center">
            {isLive ? (
              <>
                <span className="flex items-center gap-1.5 rounded-lg bg-red-600 px-2.5 py-0.5 text-sm font-black text-white">
                  <span className="h-2 w-2 rounded-full bg-white motion-safe:animate-pulse" /> LIVE
                </span>
                <BigScore a={match.points_team_a} b={match.points_team_b} />
                <span className="text-sm font-bold text-slate-600">
                  Set {match.current_set || 1} · Sets {setsA}-{setsB}
                </span>
              </>
            ) : isCompleted ? (
              <>
                <BigScore a={setsA} b={setsB} />
                <span className="text-sm font-bold text-slate-600">Sets</span>
              </>
            ) : (
              <p className="text-4xl sm:text-6xl font-black italic text-orange-600">VS</p>
            )}
          </div>
          <TeamBadge team={teamB} isWinner={isCompleted && setsB > setsA} />
        </div>

        {(isLive || (isCompleted && match.set_scores.length > 0)) && <SetTable match={match} />}

        <div className="mt-7 flex flex-wrap items-stretch justify-center gap-3">
          <ShareMatchButton title={title} />
          {isCompleted && (
            <ShareResultButton
              match={{ ...match, date: match.match_date }}
              seasonLabel={match.season ?? undefined}
              className="px-5"
            />
          )}
          {match.status === "scheduled" && !match.season && (
            <AddToCalendarLink match={match} className="px-5" />
          )}
        </div>
      </section>

      <LiveStream isLive={isLive} />
      {isCompleted && !watchedLive && match.video_url && <Recording url={match.video_url} />}

      {loggedSets.length > 0 && (
        <Section title="Point by point">
          <PointChart
            sets={loggedSets}
            names={{ a: teamA?.name ?? "Team A", b: teamB?.name ?? "Team B" }}
          />
        </Section>
      )}

      {history && teamA && teamB && (
        <Section title="Head to head">
          <HeadToHeadSection history={history} matchId={id} teamA={teamA} teamB={teamB} />
        </Section>
      )}
    </main>
  );
}
