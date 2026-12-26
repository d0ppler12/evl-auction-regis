"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { ImageDown, Undo2 } from "lucide-react";
import { subscribeAuctionSync } from "@/lib/auction-realtime";
import { adminFetch } from "@/lib/admin-fetch";
import { AuctionQueuePanel } from "@/components/auction/AuctionQueuePanel";
import { AuctionStagePanel } from "@/components/auction/AuctionStagePanel";
import { AuctionTeamsPanel } from "@/components/auction/AuctionTeamsPanel";
import { SoldCardModal } from "@/components/auction/SoldCardModal";
import { formatPoints } from "@/lib/auction-summary";
import { DEFAULT_SQUAD_SIZE, getTeamLimits } from "@/lib/max-bid";

export default function AuctionControlRoom() {
  const [auctionState, setAuctionState] = useState<any>({ current_bid: 0, is_active: false });
  const [players, setPlayers] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [squadSize, setSquadSize] = useState(DEFAULT_SQUAD_SIZE);
  const [currentPlayer, setCurrentPlayer] = useState<any>(null);
  const [selectedTeamId, setSelectedTeamId] = useState("");
  const [bidAmount, setBidAmount] = useState("");
  const [queueSearch, setQueueSearch] = useState("");
  const [banner, setBanner] = useState<"sold" | "unsold" | null>(null);
  const [time, setTime] = useState("");
  const [lastSoldId, setLastSoldId] = useState<string | null>(null);
  const [showSoldCard, setShowSoldCard] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const closeSoldCard = useCallback(() => setShowSoldCard(false), []);

  useEffect(() => {
    setTime(new Date().toLocaleTimeString());
    const clockInterval = setInterval(() => {
      setTime(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(clockInterval);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await adminFetch<any>("/api/admin/auction");
      setPlayers(data.players || []);
      setTeams(data.teams || []);
      setSquadSize(data.squadSize);
      setAuctionState(data.auctionState || { current_bid: 0, is_active: false });
      setCurrentPlayer(data.currentPlayer || null);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    refresh();

    return subscribeAuctionSync({
      setAuctionState,
      setTeams,
      setPlayers,
      setCurrentPlayer,
      onFullSync: refresh,
    });
  }, [refresh]);

  // Show an action's outcome straight from its response instead of waiting for a realtime event.
  const applyActionResult = ({ auctionState: state, currentPlayer, player, team }: any) => {
    if (!state) return;
    const updatedPlayer = currentPlayer ?? player;

    setAuctionState(state);
    setPlayers((prev) =>
      prev.map((p) => {
        if (p.id === updatedPlayer?.id) return { ...p, ...updatedPlayer };
        if (p.auction_status === "in_auction" && p.id !== state.current_player_id) {
          return { ...p, auction_status: "unsold" };
        }
        return p;
      })
    );
    if (team) {
      setTeams((prev) =>
        prev.map((t) =>
          t.id === team.id ? { ...t, purse_remaining: team.purse_remaining } : t
        )
      );
    }
    if (currentPlayer) setCurrentPlayer(currentPlayer);
    if (player?.auction_status === "sold") setLastSoldId(player.id);
  };

  const auctionAction = async (body: Record<string, unknown>) => {
    try {
      const result = await adminFetch<any>("/api/admin/auction", {
        method: "POST",
        body: JSON.stringify(body),
      });
      applyActionResult(result);
      return true;
    } catch (err: any) {
      alert(err?.message || "Auction action failed");
      return false;
    }
  };

  const handleSetPlayer = async (playerId: string) => {
    const player = players.find((p) => p.id === playerId);
    setCurrentPlayer(player);
    setBanner(null);
    // Below md the queue sits under the stage, so bring the bidding controls into view.
    if (!window.matchMedia("(min-width: 768px)").matches) {
      requestAnimationFrame(() => stageRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
    await auctionAction({ action: "set_player", player_id: playerId });
  };

  const handleIncrementBid = async (increment: number) => {
    if (!selectedTeamId) return alert("Select a bidding team first.");
    if (auctionState?.current_bid_team_id === selectedTeamId) {
      return alert("This franchise already holds the highest bid.");
    }
    await auctionAction({ action: "bid", team_id: selectedTeamId, increment });
  };

  const handleCustomBid = async () => {
    if (!selectedTeamId || !bidAmount) return;
    if (auctionState?.current_bid_team_id === selectedTeamId) {
      return alert("This franchise already holds the highest bid.");
    }
    const ok = await auctionAction({
      action: "bid",
      team_id: selectedTeamId,
      amount: parseInt(bidAmount, 10),
    });
    if (ok) setBidAmount("");
  };

  const handleMarkSold = async () => {
    if (!currentPlayer || !auctionState.current_bid_team_id) return alert("No active bid.");
    const ok = await auctionAction({ action: "sold" });
    if (!ok) return;
    setBanner("sold");
    setTimeout(async () => {
      setBanner(null);
      setCurrentPlayer(null);
      await auctionAction({ action: "clear_block" });
    }, 1000);
  };

  const handleMarkUnsold = async () => {
    if (!currentPlayer) return;
    const ok = await auctionAction({ action: "unsold" });
    if (!ok) return;
    setBanner("unsold");
    setTimeout(async () => {
      setBanner(null);
      setCurrentPlayer(null);
      await auctionAction({ action: "clear_block" });
    }, 1000);
  };

  const handleUndoSale = async (playerId: string) => {
    const player = players.find((p) => p.id === playerId);
    if (!player) return;
    const teamName = teams.find((t) => t.id === player.team_id)?.name ?? "the team";
    const price = formatPoints(player.sold_price);
    if (
      !confirm(
        `Undo the sale of ${player.full_name} to ${teamName} for ${price}?\n\n` +
          `${teamName} gets ${price} back and ${player.full_name} returns to the player queue.`
      )
    )
      return;
    const ok = await auctionAction({ action: "release_player", player_id: playerId });
    if (ok) setCurrentPlayer((prev: any) => (prev?.id === playerId ? null : prev));
    else await refresh();
  };

  const handleShufflePool = async () => {
    if (!confirm("Shuffle the remaining player queue?")) return;
    await auctionAction({ action: "shuffle_pool" });
    await refresh();
  };

  // Looked up from the lists, so a sale that is later released disappears from here.
  const lastSold = players.find((p) => p.id === lastSoldId && p.auction_status === "sold");
  const lastSoldTeam = lastSold && teams.find((t) => t.id === lastSold.team_id);

  const teamLimits = useMemo(
    () => getTeamLimits(teams, players, squadSize),
    [teams, players, squadSize]
  );

  const livePlayerId = currentPlayer?.id ?? auctionState.current_player_id ?? null;

  return (
    <div className="space-y-4 -m-2 p-2">
      {/* Broadcast header */}
      <header className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-5 sm:py-3.5 rounded-2xl border border-amber-200 bg-white shadow-sm">
        <div className="flex items-center gap-3">
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-red-600" />
          </span>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 uppercase tracking-wide sm:tracking-[0.15em]">
              Auction Control Room
            </h1>
            <p className="text-[10px] text-orange-600 font-bold uppercase tracking-widest">
              EVL Mega Draft · Live
            </p>
          </div>
        </div>
        <div className="hidden sm:block text-right">
          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Broadcast clock</p>
          <p className="text-lg font-mono font-bold text-slate-900 tabular-nums">{time}</p>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 rounded-2xl border border-amber-200 bg-white shadow-sm">
        {lastSoldTeam ? (
          <>
            <p className="font-semibold text-slate-700">
              Last sold: <span className="font-black text-slate-900">{lastSold.full_name}</span> to{" "}
              {lastSoldTeam.name} for {formatPoints(lastSold.sold_price)}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowSoldCard(true)}
                className="evl-gold-btn flex items-center gap-2 px-4 py-2 rounded-xl"
              >
                <ImageDown className="w-5 h-5" /> Get Sold card
              </button>
              <button
                type="button"
                onClick={() => handleUndoSale(lastSold.id)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl font-bold border border-red-200 bg-white text-red-700 hover:bg-red-50 transition-colors"
              >
                <Undo2 className="w-5 h-5" /> Undo sale
              </button>
            </div>
          </>
        ) : (
          <p className="text-slate-600">After each sale, its Sold card to share appears here.</p>
        )}
        <Link
          href="/auction/summary"
          target="_blank"
          className="font-bold text-orange-700 underline underline-offset-4 hover:text-orange-800"
        >
          Auction summary
        </Link>
        {showSoldCard && lastSoldTeam && (
          <SoldCardModal player={lastSold} team={lastSoldTeam} onClose={closeSoldCard} />
        )}
      </div>

      {/* 3-column layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4 lg:gap-5 min-h-0">
        <div className="min-w-0 md:col-span-1 xl:col-span-3 order-2 md:order-1 xl:order-1">
          <AuctionQueuePanel
            players={players}
            teams={teams}
            livePlayerId={livePlayerId}
            search={queueSearch}
            onSearchChange={setQueueSearch}
            onSetLive={handleSetPlayer}
            onShuffle={handleShufflePool}
            onUndoSale={handleUndoSale}
          />
        </div>

        <div ref={stageRef} className="scroll-mt-2 min-w-0 md:col-span-1 xl:col-span-6 order-1 md:order-2 xl:order-2">
          <AuctionStagePanel
            currentPlayer={currentPlayer}
            auctionState={auctionState}
            teams={teams}
            teamLimits={teamLimits}
            selectedTeamId={selectedTeamId}
            bidAmount={bidAmount}
            banner={banner}
            onSelectTeam={setSelectedTeamId}
            onBidAmountChange={setBidAmount}
            onIncrement={handleIncrementBid}
            onCustomBid={handleCustomBid}
            onSold={handleMarkSold}
            onUnsold={handleMarkUnsold}
            onPause={() => auctionAction({ action: "pause" })}
            onResume={() => auctionAction({ action: "resume" })}
            onResetLot={() => auctionAction({ action: "reset_lot" })}
          />
        </div>

        {/* Below xl the stage has its own team buttons while a player is on the block. */}
        <div className={`md:col-span-2 xl:col-span-3 order-3 ${currentPlayer ? "hidden xl:block" : ""}`}>
          <AuctionTeamsPanel
            teams={teams}
            teamLimits={teamLimits}
            squadSize={squadSize}
            activeTeamId={auctionState.current_bid_team_id ?? null}
            selectedTeamId={selectedTeamId}
            onSelectTeam={setSelectedTeamId}
            currentBid={auctionState.current_bid}
          />
        </div>
      </div>
    </div>
  );
}
