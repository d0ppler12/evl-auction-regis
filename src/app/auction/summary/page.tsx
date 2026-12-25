"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, Gavel, ImageDown, RefreshCw } from "lucide-react";
import Navbar from "@/components/navbar";
import { SoldCardModal } from "@/components/auction/SoldCardModal";
import { EmptyState } from "@/components/ui/EmptyState";
import { Loader } from "@/components/ui/Loader";
import {
  AUCTION_SUMMARY_URL,
  formatPoints,
  type AuctionSummary,
  type SoldPlayer,
  type SummaryTeam,
} from "@/lib/auction-summary";
import { fetchCached, getCachedData } from "@/lib/client-cache";
import { toPhotoThumbUrl } from "@/lib/photo-thumb";
import { usePolling } from "@/lib/use-polling";

const TOP_BUYS_COUNT = 10;
const DEFAULT_TEAM_COLOR = "#EA580C";

function PlayerPhoto({ player, className }: { player: SoldPlayer; className: string }) {
  const hasPhoto = player.photo_url && player.photo_url !== "placeholder";
  return (
    <div
      className={`shrink-0 rounded-xl overflow-hidden bg-amber-100 text-orange-600 font-black flex items-center justify-center ${className}`}
    >
      {hasPhoto ? (
        <img
          src={toPhotoThumbUrl(player.photo_url!)}
          alt=""
          loading="lazy"
          className="w-full h-full object-cover object-top"
        />
      ) : (
        player.full_name.charAt(0).toUpperCase()
      )}
    </div>
  );
}

function CardButton({ player, onOpen }: { player: SoldPlayer; onOpen: (p: SoldPlayer) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(player)}
      aria-label={`Get the Sold card for ${player.full_name}`}
      className="shrink-0 flex items-center gap-1.5 px-3 py-2.5 text-sm font-bold rounded-xl border border-amber-200 bg-amber-50 text-orange-700 hover:bg-amber-100 hover:border-orange-300 transition-colors"
    >
      <ImageDown className="w-5 h-5" /> Card
    </button>
  );
}

function TeamSummary({
  team,
  buys,
  onOpenCard,
}: {
  team: SummaryTeam;
  buys: SoldPlayer[];
  onOpenCard: (p: SoldPlayer) => void;
}) {
  const color = team.color_theme || DEFAULT_TEAM_COLOR;
  const purseLeft = team.purse_remaining ?? 0;
  const totalPurse = team.total_purse ?? 0;
  const purseLeftPercent =
    totalPurse > 0 ? Math.min(100, Math.max(0, (purseLeft / totalPurse) * 100)) : 0;
  // Bids are round numbers, so two players can share a team's highest price.
  const mostExpensive = buys.filter((p) => p.sold_price === buys[0].sold_price);
  const otherBuys = buys.slice(mostExpensive.length);

  const renderBuy = (player: SoldPlayer) => (
    <li key={player.id} className="flex items-center gap-3">
      <PlayerPhoto player={player} className="w-12 h-12 text-xl" />
      <div className="min-w-0 flex-1">
        <p className="font-bold leading-tight break-words">{player.full_name}</p>
        <p className="font-bold text-orange-700 tabular-nums">{formatPoints(player.sold_price)}</p>
      </div>
      <CardButton player={player} onOpen={onOpenCard} />
    </li>
  );

  return (
    <section className="rounded-3xl overflow-hidden bg-white border border-amber-200/80 shadow-[0_12px_32px_-12px_rgba(234,88,12,0.12)]">
      <div className="h-2" style={{ backgroundColor: color }} />
      <div className="p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-3">
          {team.logo_url && (
            <img
              src={team.logo_url}
              alt=""
              className="w-14 h-14 shrink-0 rounded-xl object-contain bg-white border border-slate-200"
            />
          )}
          <div className="min-w-0">
            <h3 className="text-xl font-black uppercase leading-tight break-words">{team.name}</h3>
            <p className="text-sm font-semibold text-slate-600">
              {buys.length} {buys.length === 1 ? "player" : "players"} bought
            </p>
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-bold text-slate-600">Purse left</span>
            <span className="text-2xl font-black tabular-nums">{formatPoints(purseLeft)}</span>
          </div>
          <div className="h-2.5 mt-1.5 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{ width: `${purseLeftPercent}%`, backgroundColor: color }}
            />
          </div>
          <p className="mt-1 text-sm text-slate-600 text-right">of {formatPoints(totalPurse)}</p>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <h4 className="text-sm font-bold text-slate-600 mb-3">Most expensive player</h4>
          {buys.length > 0 ? (
            <ul className="space-y-3">{mostExpensive.map(renderBuy)}</ul>
          ) : (
            <p className="text-slate-600">No players bought yet.</p>
          )}
        </div>

        {otherBuys.length > 0 && (
          <details className="group border-t border-slate-100 pt-3">
            <summary className="flex items-center justify-between py-1 cursor-pointer list-none [&::-webkit-details-marker]:hidden font-bold text-orange-700">
              Other players ({otherBuys.length})
              <ChevronDown className="w-5 h-5 transition-transform group-open:rotate-180" />
            </summary>
            <ul className="space-y-3 pt-3">{otherBuys.map(renderBuy)}</ul>
          </details>
        )}
      </div>
    </section>
  );
}

export default function AuctionSummaryPage() {
  const [summary, setSummary] = useState<AuctionSummary | undefined>(() =>
    getCachedData<AuctionSummary>(AUCTION_SUMMARY_URL)
  );
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [cardPlayer, setCardPlayer] = useState<SoldPlayer | null>(null);

  const load = useCallback(async (staleTimeMs: number) => {
    setLoading(true);
    try {
      setSummary(await fetchCached<AuctionSummary>(AUCTION_SUMMARY_URL, { staleTimeMs }));
      setFailed(false);
    } catch (err) {
      console.error("Failed to load the auction summary:", err);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(15_000);
  }, [load]);

  // No timer: update when the visitor comes back to the tab, or taps Refresh.
  usePolling(() => void load(15_000), null);

  const closeCard = useCallback(() => setCardPlayer(null), []);

  const teamsById = useMemo(
    () => new Map(summary?.teams.map((t) => [t.id, t])),
    [summary]
  );

  const soldPlayers = summary?.soldPlayers ?? [];
  const topBuys = soldPlayers.slice(0, TOP_BUYS_COUNT);
  const totalSpent = soldPlayers.reduce((sum, p) => sum + p.sold_price, 0);
  const cardTeam = cardPlayer?.team_id ? teamsById.get(cardPlayer.team_id) : undefined;

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14 space-y-10">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-4xl md:text-6xl font-black italic tracking-tighter uppercase leading-none">
            Auction{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 pr-2">
              summary
            </span>
          </h1>
          <button
            type="button"
            onClick={() => void load(0)}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-amber-300 font-bold text-orange-700 hover:bg-amber-50 disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </header>

        {failed && (
          <p
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 font-semibold text-red-800"
          >
            {summary
              ? "The latest results couldn't be loaded, so these may be out of date."
              : "The auction summary couldn't be loaded. Please tap Refresh to try again."}
          </p>
        )}

        {!summary && loading && <Loader />}

        {summary && (
          <>
            {soldPlayers.length === 0 ? (
              <EmptyState
                icon={<Gavel className="w-8 h-8" />}
                title="No players sold yet"
                description="Top buys will appear here once the auction starts."
              />
            ) : (
              <>
                <dl className="grid grid-cols-2 md:grid-cols-3 rounded-3xl bg-slate-900 text-white overflow-hidden">
                  {[
                    { label: "Players sold", value: soldPlayers.length.toLocaleString("en-IN") },
                    { label: "Highest price", value: formatPoints(soldPlayers[0].sold_price) },
                    { label: "Total spent", value: formatPoints(totalSpent) },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="p-5 sm:p-7 last:col-span-2 md:last:col-span-1 last:border-t md:last:border-t-0 border-white/10"
                    >
                      <dt className="font-bold text-amber-400">{stat.label}</dt>
                      <dd className="mt-1 text-2xl sm:text-4xl font-black tabular-nums">
                        {stat.value}
                      </dd>
                    </div>
                  ))}
                </dl>

                <section>
                  <h2 className="text-2xl md:text-3xl font-black uppercase mb-4">Top buys</h2>
                  <ol className="grid lg:grid-cols-2 gap-3 lg:grid-flow-col lg:[grid-template-rows:repeat(var(--rows),auto)]"
                    style={{ "--rows": Math.ceil(topBuys.length / 2) } as React.CSSProperties}
                  >
                    {topBuys.map((player) => {
                      const team = player.team_id ? teamsById.get(player.team_id) : undefined;
                      // Equal prices share a rank.
                      const rank =
                        topBuys.findIndex((p) => p.sold_price === player.sold_price) + 1;
                      return (
                        <li
                          key={player.id}
                          className="flex items-center gap-3 sm:gap-4 p-3 rounded-2xl bg-white border border-amber-200/80"
                        >
                          <span className="w-7 shrink-0 text-center text-2xl font-black text-orange-600 tabular-nums">
                            {rank}
                          </span>
                          <PlayerPhoto player={player} className="w-14 h-14 text-2xl" />
                          <div className="min-w-0 flex-1 sm:flex sm:items-center sm:justify-between sm:gap-4">
                            <div className="min-w-0">
                              <p className="text-lg font-bold leading-tight break-words">
                                {player.full_name}
                              </p>
                              <p className="text-sm font-semibold text-slate-600 break-words">
                                {team?.name}
                              </p>
                            </div>
                            <p className="shrink-0 text-lg font-black text-orange-700 tabular-nums">
                              {formatPoints(player.sold_price)}
                            </p>
                          </div>
                          {team && <CardButton player={player} onOpen={setCardPlayer} />}
                        </li>
                      );
                    })}
                  </ol>
                </section>
              </>
            )}

            {summary.teams.length > 0 && (
              <section>
                <h2 className="text-2xl md:text-3xl font-black uppercase mb-4">Teams</h2>
                <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5 items-start">
                  {summary.teams.map((team) => (
                    <TeamSummary
                      key={team.id}
                      team={team}
                      buys={soldPlayers.filter((p) => p.team_id === team.id)}
                      onOpenCard={setCardPlayer}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {cardPlayer && cardTeam && (
        <SoldCardModal player={cardPlayer} team={cardTeam} onClose={closeCard} />
      )}
    </div>
  );
}
