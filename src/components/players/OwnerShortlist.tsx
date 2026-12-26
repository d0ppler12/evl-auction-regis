"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Lock, Search, Star } from "lucide-react";
import { PlayerDetailModal, type PlayerDetail } from "@/components/players/PlayerDetailModal";
import { formatPoints } from "@/lib/auction-summary";
import { fetchCached, getCachedData, PLAYERS_URL } from "@/lib/client-cache";
import { refreshLiveNow, useLiveNow } from "@/lib/live-now";
import { toPhotoThumbUrl } from "@/lib/photo-thumb";
import { usePolling } from "@/lib/use-polling";
import { useShortlist, type ShortlistResponse } from "@/lib/use-shortlist";

type PlayersResponse = { players?: PlayerDetail[] };

// Quicker than the live bar, so an owner has time to bid. Answers come from Vercel's cache.
const AUCTION_POLL_MS = 6_000;
// Between auctions, so the first player up isn't missed.
const IDLE_POLL_MS = 20_000;
// The players list is cached for 10 seconds, so read it once that has passed.
const RESULT_DELAY_MS = 12_000;

function getStatus(player: PlayerDetail, onBlock: boolean) {
  if (onBlock) return { text: "Up for bidding now", className: "text-red-700" };
  if (player.auction_status === "sold") {
    return {
      text: `Sold to ${player.teams?.name ?? "a team"} for ${formatPoints(player.sold_price)}`,
      className: "text-slate-500",
    };
  }
  return { text: `Base price ${formatPoints(player.base_price)}`, className: "text-slate-600" };
}

function PlayerRow({
  player,
  onBlock,
  shortlisted,
  onToggle,
  onOpen,
}: {
  player: PlayerDetail;
  onBlock: boolean;
  shortlisted: boolean;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const status = getStatus(player, onBlock);
  return (
    <li
      className={`flex items-center gap-2 rounded-2xl border pr-2 ${
        onBlock ? "border-red-300 bg-red-50" : "border-slate-200 bg-white"
      }`}
    >
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-center gap-3 p-3 text-left"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-amber-200 bg-amber-50 font-black text-orange-600">
          {player.photo_url && player.photo_url !== "placeholder" ? (
            <img
              src={toPhotoThumbUrl(player.photo_url)}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            player.full_name.charAt(0)
          )}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold text-slate-900">
            {player.full_name}
          </span>
          <span className={`block text-xs font-medium ${status.className}`}>{status.text}</span>
        </span>
      </button>
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={shortlisted}
        aria-label={`${shortlisted ? "Remove" : "Add"} ${player.full_name.trim()} ${
          shortlisted ? "from" : "to"
        } your shortlist`}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-amber-100"
      >
        <Star
          className={`h-5 w-5 ${shortlisted ? "fill-amber-400 text-amber-500" : "text-slate-400"}`}
        />
      </button>
    </li>
  );
}

function Shortlist({
  shortlist,
  error,
  setShortlisted,
}: {
  shortlist: ShortlistResponse;
  error: string | null;
  setShortlisted: (playerId: string, shortlisted: boolean) => void;
}) {
  const [pool, setPool] = useState(() => getCachedData<PlayersResponse>(PLAYERS_URL)?.players);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState("");
  const [openPlayer, setOpenPlayer] = useState<PlayerDetail | null>(null);
  const closePlayer = useCallback(() => setOpenPlayer(null), []);

  const load = useCallback((staleTimeMs: number) => {
    fetchCached<PlayersResponse>(PLAYERS_URL, { staleTimeMs })
      .then((data) => {
        setPool(data.players ?? []);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);
  useEffect(() => load(30_000), [load]);

  const auction = useLiveNow().data?.auction ?? null;
  const onBlockId = auction?.player_status === "in_auction" ? auction.player_id : null;
  const ids = useMemo(() => new Set(shortlist.playerIds), [shortlist.playerIds]);

  usePolling(refreshLiveNow, ids.size === 0 ? null : auction ? AUCTION_POLL_MS : IDLE_POLL_MS);

  // Each time the block changes, someone was probably just sold.
  const auctionStep = auction ? `${auction.player_id}:${auction.player_status}` : null;
  useEffect(() => {
    if (!auctionStep) return;
    const timer = window.setTimeout(() => load(0), RESULT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [auctionStep, load]);

  const others = (pool ?? []).filter((p) => p.id !== shortlist.ownerId);
  const saved = others.filter((p) => ids.has(p.id));
  const query = search.trim().toLowerCase();
  const candidates = others.filter(
    (p) => p.auction_status !== "sold" && p.full_name.toLowerCase().includes(query)
  );
  const onBlock = onBlockId && ids.has(onBlockId) ? onBlockId : null;

  const renderRow = (player: PlayerDetail) => (
    <PlayerRow
      key={player.id}
      player={player}
      onBlock={player.id === onBlockId}
      shortlisted={ids.has(player.id)}
      onToggle={() => setShortlisted(player.id, !ids.has(player.id))}
      onOpen={() => setOpenPlayer(player)}
    />
  );

  return (
    <section className="rounded-3xl p-6 lg:p-8 bg-white border border-amber-200/80 shadow-[0_12px_32px_-12px_rgba(234,88,12,0.12)]">
      <h3 className="text-xs font-black text-slate-500 tracking-widest uppercase flex items-center gap-2">
        <Star className="w-4 h-4 text-orange-600" /> My Shortlist
      </h3>
      <p className="mt-2 mb-5 flex items-start gap-1.5 text-sm text-slate-600">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Players you want for {shortlist.team?.name}. Other owners and visitors can&apos;t see this
        list.
      </p>

      <div role="status">
        {onBlock && (
          <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-red-600 p-4 text-white">
            <div className="min-w-0">
              <p className="text-lg font-black">{auction?.player_name} is up now</p>
              <p className="text-sm font-medium">
                {auction?.team_name
                  ? `${auction.team_name} leads with ${formatPoints(auction.bid)}`
                  : `No bids yet, starting at ${formatPoints(auction?.bid)}`}
              </p>
            </div>
            <Link
              href="/auction"
              className="shrink-0 rounded-xl bg-white px-5 py-3 text-center text-sm font-bold text-red-700"
            >
              Watch the auction
            </Link>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="mb-4 text-sm font-semibold text-red-700">
          {error}
        </p>
      )}

      {!pool ? (
        <p className="text-sm text-slate-600">
          {failed ? "Couldn't load the players. Please refresh the page." : "Loading players..."}
        </p>
      ) : (
        <>
          {saved.length > 0 ? (
            <ul className="space-y-2">{saved.map(renderRow)}</ul>
          ) : (
            <p className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center text-sm text-slate-600">
              Your shortlist is empty. Add players, and you&apos;ll see here when one comes up for
              bidding.
            </p>
          )}

          <button
            type="button"
            onClick={() => setAdding(!adding)}
            aria-expanded={adding}
            className="mt-4 min-h-11 w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 text-sm font-bold text-slate-950"
          >
            {adding ? "Done" : "Add players"}
          </button>

          {adding && (
            <div className="mt-4">
              <div className="relative mb-3">
                <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search players"
                  aria-label="Search players"
                  className="w-full rounded-xl border border-amber-200 bg-amber-50/40 py-3 pl-11 pr-4 text-base text-slate-900 placeholder:text-slate-500 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                />
              </div>
              {candidates.length > 0 ? (
                <ul className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                  {candidates.map(renderRow)}
                </ul>
              ) : (
                <p className="py-4 text-center text-sm text-slate-600">
                  {query ? "No players match your search." : "No players are available yet."}
                </p>
              )}
            </div>
          )}
        </>
      )}

      <PlayerDetailModal player={openPlayer} onClose={closePlayer} />
    </section>
  );
}

/** The private shortlist, shown only when the signed-in player owns a team. */
export default function OwnerShortlist() {
  const { shortlist, error, setShortlisted } = useShortlist();
  if (!shortlist) return null;
  return <Shortlist shortlist={shortlist} error={error} setShortlisted={setShortlisted} />;
}
