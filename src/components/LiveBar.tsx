"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { formatPoints } from "@/lib/auction-summary";
import { refreshLiveNow, useLiveNow, type LiveNow } from "@/lib/live-now";

const BAR_HEIGHT = "3.5rem";

// Plain checks through Vercel's shared cache, not Ably: its free plan limits connections
// and messages, and those are for people watching the auction itself.
const MATCH_POLL_MS = 10_000;
const AUCTION_POLL_MS = 15_000;
// The fixtures page and the match's own page already follow the live match by themselves.
const FOLLOWING_POLL_MS = 60_000;
const IDLE_POLL_MS = 120_000;
const MAX_BACKOFF_MS = 5 * 60_000;
// After this many failed checks in a row the score could be old, so hide it.
const MAX_FAILURES = 3;

/** Admin pages, volunteer scorer links, video overlays, the big screen, the launch page and the live auction itself. */
function isExcluded(pathname: string) {
  return (
    ["/auction", "/auction/display", "/auction-youtube", "/live-score-youtube", "/launch"].includes(
      pathname
    ) || /^\/(admin|score)(\/|$)/.test(pathname)
  );
}

export default function LiveBar() {
  const pathname = usePathname() ?? "";
  const excluded = isExcluded(pathname);
  const { data, checkedAt, failures } = useLiveNow();

  const auction = data?.auction ?? null;
  const match = data?.match ?? null;
  const isFollowing = pathname === "/fixtures" || pathname === `/match/${match?.id}`;

  const baseDelay = auction
    ? AUCTION_POLL_MS
    : match
      ? isFollowing
        ? FOLLOWING_POLL_MS
        : MATCH_POLL_MS
      : IDLE_POLL_MS;
  const delay = Math.min(baseDelay * 2 ** failures, MAX_BACKOFF_MS);

  // Each check updates `checkedAt`, which schedules the next one.
  useEffect(() => {
    if (excluded) return;
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      if (document.hidden) return; // resumes on visibilitychange
      timer = window.setTimeout(refreshLiveNow, Math.max(0, checkedAt + delay - Date.now()));
    };
    const onVisibilityChange = () => {
      schedule();
      if (!document.hidden) void refreshLiveNow();
    };
    schedule();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [excluded, checkedAt, delay]);

  const showMatch = !auction && match && !isFollowing;
  const visible = !excluded && failures < MAX_FAILURES && Boolean(auction || showMatch);

  // Leaves room below the page, so the bar never covers the end of it.
  useEffect(() => {
    if (!visible) return;
    const { style } = document.documentElement;
    style.setProperty(
      "--live-bar-height",
      `calc(${BAR_HEIGHT} + env(safe-area-inset-bottom, 0px))`
    );
    return () => {
      style.removeProperty("--live-bar-height");
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <Link
      href={auction ? "/auction" : `/match/${match?.id}`}
      prefetch={false}
      className="group fixed inset-x-0 bottom-0 z-40 border-t-2 border-amber-400 bg-slate-900 text-white shadow-[0_-10px_30px_-12px_rgba(15,23,42,0.45)] outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-amber-400"
      style={{
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
        paddingLeft: "env(safe-area-inset-left, 0px)",
        paddingRight: "env(safe-area-inset-right, 0px)",
      }}
    >
      <div
        className="mx-auto flex max-w-[1400px] items-center gap-3 px-3 sm:px-6 lg:px-8"
        style={{ height: BAR_HEIGHT }}
      >
        <span className="flex shrink-0 items-center gap-1.5 rounded-lg bg-red-600 px-2.5 py-1 text-xs font-black tracking-widest">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-white motion-safe:animate-pulse" />
          LIVE
        </span>
        {auction ? <AuctionStatus auction={auction} /> : match && <MatchStatus match={match} />}
        <span className="flex shrink-0 items-center gap-1 text-xs font-black uppercase tracking-wider text-amber-400">
          <span className="sr-only sm:not-sr-only">{auction ? "Watch auction" : "Live score"}</span>
          <ChevronRight
            aria-hidden="true"
            className="h-5 w-5 transition-transform group-hover:translate-x-0.5"
          />
        </span>
      </div>
    </Link>
  );
}

function MatchStatus({ match }: { match: NonNullable<LiveNow["match"]> }) {
  return (
    <span className="flex min-w-0 flex-1 items-center justify-center gap-2 sm:gap-3">
      <TeamName team={match.team_a} />
      <span className="flex shrink-0 flex-col items-center leading-none">
        <span className="whitespace-nowrap text-xl font-black tabular-nums">
          {match.points_team_a ?? 0} - {match.points_team_b ?? 0}
        </span>
        <span className="mt-1 whitespace-nowrap text-[11px] font-bold uppercase tracking-wider text-slate-300">
          Set {match.current_set || 1}
          <span className="hidden sm:inline">
            {" "}
            · Sets {match.sets_team_a ?? 0}-{match.sets_team_b ?? 0}
          </span>
        </span>
      </span>
      <TeamName team={match.team_b} reverse />
    </span>
  );
}

function TeamName({
  team,
  reverse = false,
}: {
  team: { name: string; logo_url: string | null };
  reverse?: boolean;
}) {
  return (
    <span
      className={`flex min-w-0 flex-1 items-center justify-end gap-2 ${
        reverse ? "flex-row-reverse" : ""
      }`}
    >
      <span className="truncate text-sm font-black uppercase sm:text-base">{team.name}</span>
      {team.logo_url && (
        <img
          src={team.logo_url}
          alt=""
          className="hidden h-8 w-8 shrink-0 rounded-md bg-white object-cover min-[400px]:block"
        />
      )}
    </span>
  );
}

function AuctionStatus({ auction }: { auction: NonNullable<LiveNow["auction"]> }) {
  const { player_name, player_status, team_name, bid, is_active } = auction;

  if (!player_name) {
    return <Status title="Player auction">Next player coming up</Status>;
  }

  const isSold = player_status === "sold";
  if (player_status === "unsold") return <Status title={player_name}>Unsold</Status>;

  return (
    <Status title={player_name} amount={formatPoints(bid)}>
      {isSold
        ? `Sold to ${team_name ?? "a team"}`
        : !is_active
          ? "Bidding paused"
          : team_name
            ? `Bid by ${team_name}`
            : "Base price, no bids yet"}
    </Status>
  );
}

function Status({
  title,
  amount,
  children,
}: {
  title: string;
  amount?: string;
  children: ReactNode;
}) {
  return (
    <>
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="truncate text-base font-black uppercase">{title}</span>
        <span className="truncate text-xs font-bold text-slate-300">{children}</span>
      </span>
      {amount && (
        <span className="shrink-0 whitespace-nowrap text-xl font-black tabular-nums text-amber-400">
          {amount}
        </span>
      )}
    </>
  );
}
