import type { ReactNode } from "react";
import Image from "next/image";
import type { HeadToHead } from "@/lib/head-to-head";
import type { SetScore } from "@/lib/set-scores";

// Sizes are in rem because the overlay scales the root font with the stream size.

export type OverlayTeam = {
  id: string;
  name: string;
  logo_url: string | null;
  color_theme: string | null;
};

export type OverlayMatch = {
  id: string;
  team_a: OverlayTeam;
  team_b: OverlayTeam;
  sets_team_a: number;
  sets_team_b: number;
  points_team_a: number;
  points_team_b: number;
  current_set: number;
  set_scores: SetScore[] | null;
  status: string;
};

type Side = "a" | "b";

function TeamBadge({
  team,
  large = false,
  dimmed = false,
}: {
  team: OverlayTeam;
  large?: boolean;
  dimmed?: boolean;
}) {
  return (
    <div className={`min-w-0 text-center ${dimmed ? "opacity-[0.55]" : ""}`}>
      <div
        className={`relative mx-auto mb-2 overflow-hidden rounded-2xl border border-slate-200 bg-white border-b-[0.35rem] ${
          large ? "w-[9.5rem] h-[9.5rem]" : "w-[6.25rem] h-[6.25rem]"
        }`}
        style={{ borderBottomColor: team.color_theme || "#475569" }}
      >
        {team.logo_url ? (
          <Image src={team.logo_url} alt="" fill className="object-contain p-1" />
        ) : (
          <span className="flex h-full items-center justify-center text-4xl font-bold text-slate-900">
            {team.name.charAt(0)}
          </span>
        )}
      </div>
      <div className={`font-bold uppercase leading-tight text-slate-900 ${large ? "text-[1.9rem]" : "text-[1.6rem]"}`}>
        {team.name}
      </div>
    </div>
  );
}

function LowerCard({
  title,
  left,
  right,
  dimmed,
  footer,
  children,
}: {
  title: string;
  left: OverlayTeam;
  right: OverlayTeam;
  dimmed?: "left" | "right";
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="absolute bottom-[8.5rem] inset-x-0 mx-auto w-[50rem] overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-2xl">
      <div className="pt-3 text-center text-[1.5rem] font-bold uppercase italic leading-tight text-gradient-cyan-blue">
        {title}
      </div>
      <div className="grid grid-cols-[1fr_17rem_1fr] items-center px-6 pt-1 pb-3">
        <TeamBadge team={left} dimmed={dimmed === "left"} />
        <div className="text-center text-slate-900">{children}</div>
        <TeamBadge team={right} dimmed={dimmed === "right"} />
      </div>
      <div className="bg-gradient-to-r from-amber-400 via-amber-400 to-orange-500 px-4 text-center font-bold text-slate-950">{footer}</div>
    </div>
  );
}

const NO_MEETING = "No past meeting on record";

function describeHeadToHead(headToHead: HeadToHead, match: OverlayMatch) {
  const { wins, lastMeeting, lastSeason } = headToHead;
  if (!lastMeeting) return lastSeason ? `Did not meet in ${lastSeason.name}` : NO_MEETING;
  if (wins.a === wins.b) return `Level at ${wins.a}-${wins.b}`;
  const leader = wins.a > wins.b ? match.team_a : match.team_b;
  return `${leader.name} lead ${Math.max(wins.a, wins.b)}-${Math.min(wins.a, wins.b)}`;
}

/** Shown from Go Live until the first point. */
export function HeadToHeadCard({
  match,
  headToHead,
}: {
  match: OverlayMatch;
  headToHead: HeadToHead;
}) {
  const { wins, lastMeeting, lastSeason } = headToHead;
  const teams = { left: match.team_a, right: match.team_b };

  if (lastMeeting) {
    const winner = lastMeeting.winner === "a" ? match.team_a : match.team_b;
    return (
      <LowerCard
        title="Head to head"
        {...teams}
        footer={
          <p className="py-2 text-[1.25rem]">
            Last met: {lastMeeting.label}, {winner.name} won {lastMeeting.winnerSets}-
            {lastMeeting.loserSets}
          </p>
        }
      >
        <div className="text-[5rem] font-bold leading-[4.6rem]">
          {wins.a}-{wins.b}
        </div>
        <div className="text-base font-bold tracking-widest text-slate-600">MATCHES WON</div>
      </LowerCard>
    );
  }

  return (
    <LowerCard
      title={lastSeason ? `${lastSeason.name} record` : "Next match"}
      {...teams}
      footer={
        <p className="py-2 text-[1.25rem]">
          {lastSeason ? `These teams did not meet in ${lastSeason.name}` : NO_MEETING}
        </p>
      }
    >
      {lastSeason ? (
        <>
          <div className="whitespace-nowrap text-[3.6rem] font-bold leading-[4.2rem]">
            {lastSeason.a.won}-{lastSeason.a.lost} | {lastSeason.b.won}-{lastSeason.b.lost}
          </div>
          <div className="text-base font-bold tracking-widest text-slate-600">WON - LOST</div>
        </>
      ) : (
        <div className="text-[5rem] font-bold leading-[4.6rem]">VS</div>
      )}
    </LowerCard>
  );
}

/** Shown for a short time after a set ends, with the teams on the sides they have now. */
export function SetResultCard({
  match,
  setNumber,
  leftSide,
  headToHead,
}: {
  match: OverlayMatch;
  setNumber: number;
  leftSide: Side;
  headToHead: HeadToHead | null;
}) {
  const set = match.set_scores?.[setNumber - 1];
  if (!set) return null;

  const rightSide: Side = leftSide === "a" ? "b" : "a";
  const teams = { a: match.team_a, b: match.team_b };
  const winnerSide: Side = set.a > set.b ? "a" : "b";

  return (
    <LowerCard
      title={`Set ${setNumber} result`}
      left={teams[leftSide]}
      right={teams[rightSide]}
      dimmed={winnerSide === leftSide ? "right" : "left"}
      footer={
        headToHead ? (
          <p className="py-1 text-[1.1rem]">
            <span className="mr-3 text-[0.9rem] tracking-widest">HEAD TO HEAD</span>
            {describeHeadToHead(headToHead, match)}
          </p>
        ) : (
          <div className="h-1" />
        )
      }
    >
      <div className="text-[6.25rem] font-bold leading-[5.8rem]">
        {set[leftSide]}-{set[rightSide]}
      </div>
      <div className="text-[1.25rem] font-bold uppercase leading-snug tracking-wider">
        {teams[winnerSide].name} win set {setNumber}
      </div>
    </LowerCard>
  );
}

/** Shown after End Match, until the next match goes live. */
export function MatchResultCard({ match }: { match: OverlayMatch }) {
  const { team_a, team_b, sets_team_a, sets_team_b } = match;
  const sets = match.set_scores ?? [];
  const winner = sets_team_a === sets_team_b ? null : sets_team_a > sets_team_b ? team_a : team_b;

  return (
    <div className="absolute top-[5.4rem] inset-x-0 mx-auto w-[58rem] overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-2xl">
      <div className="pt-5 text-center text-[1.35rem] font-bold tracking-widest text-slate-600">
        MATCH RESULT
      </div>
      {winner && (
        <div className="px-6 pb-4 text-center text-[3.8rem] font-bold uppercase italic leading-[4.1rem] text-gradient-cyan-blue">
          {winner.name} win
        </div>
      )}
      <div className="grid grid-cols-[1fr_17rem_1fr] items-center px-6 pb-6">
        <TeamBadge team={team_a} large dimmed={winner === team_b} />
        <div className="text-center text-slate-900">
          <div className="text-[8rem] font-bold leading-[7.2rem]">
            {sets_team_a}-{sets_team_b}
          </div>
          <div className="text-base font-bold tracking-widest text-slate-600">SETS</div>
        </div>
        <TeamBadge team={team_b} large dimmed={winner === team_a} />
      </div>
      {sets.length > 0 && (
        <div className="flex flex-wrap justify-center gap-x-14 bg-gradient-to-r from-amber-400 via-amber-400 to-orange-500 px-6 py-3 text-[2rem] font-bold leading-tight text-slate-950">
          {sets.map((set, index) => (
            <span key={index}>
              <span className="mr-3 text-[1.1rem] tracking-widest">SET {index + 1}</span>
              {set.a}-{set.b}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
