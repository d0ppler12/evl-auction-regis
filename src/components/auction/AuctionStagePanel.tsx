"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Pause, RotateCcw, Gavel, XCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";

type Player = {
  id: string;
  full_name: string;
  photo_url?: string;
  jersey_number?: number | null;
  base_price?: number;
  wing_building?: string;
  team_id?: string | null;
};

type Team = { id: string; name: string; logo_url?: string; purse_remaining?: number };

interface AuctionStagePanelProps {
  currentPlayer: Player | null;
  auctionState: {
    current_bid?: number;
    current_bid_team_id?: string | null;
    is_active?: boolean;
  };
  teams: Team[];
  selectedTeamId: string;
  bidAmount: string;
  banner: "sold" | "unsold" | null;
  onSelectTeam: (id: string) => void;
  onBidAmountChange: (v: string) => void;
  onIncrement: (n: number) => void;
  onCustomBid: () => void;
  onSold: () => void;
  onUnsold: () => void;
  onPause: () => void;
  onResume: () => void;
  onResetLot: () => void;
}

const TIMER_SECONDS = 30;

export function AuctionStagePanel({
  currentPlayer,
  auctionState,
  teams,
  selectedTeamId,
  bidAmount,
  banner,
  onSelectTeam,
  onBidAmountChange,
  onIncrement,
  onCustomBid,
  onSold,
  onUnsold,
  onPause,
  onResume,
  onResetLot,
}: AuctionStagePanelProps) {
  const [timer, setTimer] = useState(TIMER_SECONDS);
  const leadingTeam = teams.find((t) => t.id === auctionState.current_bid_team_id);
  const isActive = auctionState.is_active && currentPlayer;

  useEffect(() => {
    if (currentPlayer && auctionState.is_active) setTimer(TIMER_SECONDS);
  }, [currentPlayer?.id, auctionState.is_active, auctionState.current_bid, auctionState.current_bid_team_id]);

  useEffect(() => {
    if (!isActive) return;
    const t = setInterval(() => setTimer((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [isActive, currentPlayer?.id]);

  const playerFranchise = currentPlayer?.team_id
    ? teams.find((t) => t.id === currentPlayer.team_id)
    : null;

  return (
    <div className="relative flex flex-col md:min-h-[520px] lg:min-h-[calc(100vh-10rem)] rounded-2xl border border-amber-200 bg-white md:overflow-hidden shadow-sm">
      <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80%] h-40 bg-amber-100/60 blur-[80px]" />
        <div className="absolute bottom-0 right-0 w-64 h-64 bg-orange-100/50 blur-[100px]" />
      </div>

      <div className="relative px-4 py-3 rounded-t-2xl border-b border-amber-100 bg-amber-50/50 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${isActive ? "bg-red-600 animate-pulse" : "bg-amber-500"}`} />
          <span className="text-xs font-black uppercase tracking-widest text-slate-900">
            {isActive ? "Live Auction" : currentPlayer ? "Paused" : "Standby"}
          </span>
        </div>
        {currentPlayer && (
          <div className="flex items-center gap-2 font-mono">
            <span className="text-[10px] text-slate-500 uppercase font-bold">Timer</span>
            <span
              className={`text-lg font-black tabular-nums ${
                timer <= 5 && isActive ? "text-red-600 animate-pulse" : "text-orange-600"
              }`}
            >
              {String(Math.floor(timer / 60)).padStart(2, "0")}:{String(timer % 60).padStart(2, "0")}
            </span>
          </div>
        )}
      </div>

      <AnimatePresence>
        {banner === "sold" && (
          <motion.div
            initial={{ opacity: 0, y: -40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute inset-x-0 top-20 z-30 flex justify-center pointer-events-none"
          >
            <div className="px-12 py-4 bg-emerald-500 border-2 border-emerald-200 rounded-2xl shadow-xl shadow-emerald-500/30">
              <p className="text-3xl font-black text-white uppercase tracking-[0.3em]">SOLD</p>
            </div>
          </motion.div>
        )}
        {banner === "unsold" && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-x-0 top-20 z-30 flex justify-center pointer-events-none"
          >
            <div className="px-12 py-4 bg-rose-500 border-2 border-rose-200 rounded-2xl shadow-xl shadow-rose-500/30">
              <p className="text-2xl font-black text-white uppercase tracking-[0.25em]">UNSOLD</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative flex-1 flex flex-col p-4 sm:p-6 md:overflow-y-auto">
        {!currentPlayer ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-4 md:py-12">
            <motion.div
              animate={{ scale: [1, 1.05, 1], opacity: [0.6, 1, 0.6] }}
              transition={{ repeat: Infinity, duration: 3 }}
              className="w-20 h-20 md:w-32 md:h-32 rounded-full border-2 border-dashed border-amber-300 bg-amber-50 flex items-center justify-center mb-4 md:mb-6"
            >
              <Gavel className="w-9 h-9 md:w-14 md:h-14 text-orange-600" />
            </motion.div>
            <h3 className="text-xl font-black text-slate-900 uppercase tracking-widest mb-2">Auction Stage Ready</h3>
            <p className="text-slate-600 text-sm max-w-xs">
              Select a player from the queue to begin the live draft broadcast.
            </p>
            <motion.div
              className="hidden md:flex mt-8 gap-2"
              animate={{ opacity: [0.4, 1, 0.4] }}
              transition={{ repeat: Infinity, duration: 2 }}
            >
              {[0, 1, 2].map((i) => (
                <span key={i} className="w-2 h-2 rounded-full bg-orange-500" />
              ))}
            </motion.div>
          </div>
        ) : (
          <>
            <div className="relative flex flex-row items-center gap-4 sm:gap-6 mb-4 sm:mb-6">
              {currentPlayer.jersey_number != null && (
                <span className="absolute right-4 top-0 text-[100px] sm:text-[140px] font-black text-orange-900/[0.06] font-display leading-none pointer-events-none select-none">
                  {currentPlayer.jersey_number}
                </span>
              )}
              <div className="relative shrink-0">
                <div className="absolute -inset-2 bg-amber-200/70 blur-xl rounded-3xl" />
                <div className="relative w-24 h-28 sm:w-44 sm:h-52 rounded-2xl border-2 border-amber-200 overflow-hidden bg-amber-50 shadow-md">
                  {currentPlayer.photo_url && currentPlayer.photo_url !== "placeholder" ? (
                    <img src={currentPlayer.photo_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-6xl font-black text-orange-600">
                      {currentPlayer.full_name?.charAt(0)}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex-1 min-w-0 text-left z-10">
                <p className="text-[10px] font-bold text-orange-600 uppercase tracking-[0.3em] mb-1">On the block</p>
                <h2 className="text-2xl leading-tight sm:text-4xl font-black text-slate-900 uppercase tracking-tight break-words mb-1 sm:mb-2">
                  {currentPlayer.full_name}
                </h2>
                <p className="text-sm text-slate-600 mb-2 sm:mb-4 font-semibold">
                  Player · Base {currentPlayer.base_price?.toLocaleString() ?? 0} pts
                </p>
                {(playerFranchise || leadingTeam) && (
                  <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200">
                    {(playerFranchise?.logo_url || leadingTeam?.logo_url) && (
                      <img
                        src={playerFranchise?.logo_url || leadingTeam?.logo_url}
                        alt=""
                        className="w-6 h-6 rounded object-cover"
                      />
                    )}
                    <span className="text-sm font-bold text-slate-900">
                      {playerFranchise?.name || leadingTeam?.name}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="relative rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-white to-amber-50 p-3 sm:p-6 mb-4 sm:mb-6 text-center shadow-sm">
              <p className="text-xs font-bold text-amber-700 uppercase tracking-[0.2em] mb-1 sm:mb-2">Current highest bid</p>
              <motion.p
                key={auctionState.current_bid}
                initial={{ scale: 1.08 }}
                animate={{ scale: 1 }}
                className={`text-5xl sm:text-6xl font-black font-mono text-amber-500 ${
                  isActive ? "animate-pulse" : ""
                }`}
              >
                {(auctionState.current_bid ?? 0).toLocaleString()}
              </motion.p>
              <p className="text-sm font-bold text-slate-700 mt-1 sm:mt-3">
                Leading: <span className="text-emerald-600">{leadingTeam?.name || "—"}</span>
              </p>
            </div>

            <div className="mt-auto flex flex-col gap-3 sm:gap-4 border-t border-slate-100 pt-4">
              {/* From xl up, teams are picked in the panel beside the stage. */}
              <div className="xl:hidden">
                <p className="mb-2 text-xs font-bold text-slate-600">Tap the team that is bidding</p>
                <div className="grid grid-cols-2 gap-2">
                  {teams.map((t) => {
                    const isLeading = t.id === auctionState.current_bid_team_id;
                    const purse = (t.purse_remaining ?? 0) - (isLeading ? auctionState.current_bid ?? 0 : 0);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        aria-pressed={selectedTeamId === t.id}
                        onClick={() => onSelectTeam(t.id)}
                        className={`min-w-0 rounded-xl border px-3 py-1.5 text-left transition-colors ${
                          isLeading ? "bg-emerald-50" : selectedTeamId === t.id ? "bg-amber-50" : "bg-white"
                        } ${
                          selectedTeamId === t.id
                            ? "border-orange-500 ring-2 ring-orange-500/30"
                            : isLeading
                            ? "border-emerald-400"
                            : "border-slate-200"
                        }`}
                      >
                        <span className="block truncate text-sm font-bold text-slate-900">{t.name}</span>
                        <span className="block text-xs font-mono font-bold text-emerald-700">
                          {purse.toLocaleString()} left
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {auctionState.is_active ? (
                  <button
                    type="button"
                    onClick={onPause}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold uppercase hover:bg-amber-100"
                  >
                    <Pause className="w-4 h-4" /> Pause
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onResume}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase hover:bg-emerald-100"
                  >
                    <Play className="w-4 h-4" /> Resume
                  </button>
                )}
                <button
                  type="button"
                  onClick={onResetLot}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold uppercase hover:bg-slate-200"
                >
                  <RotateCcw className="w-4 h-4" /> Reset Lot
                </button>
              </div>

              <div className="flex gap-2 md:order-2">
                <input
                  type="number"
                  value={bidAmount}
                  onChange={(e) => onBidAmountChange(e.target.value)}
                  placeholder="Custom bid"
                  className="flex-1 min-w-0 bg-white border border-slate-200 rounded-xl px-4 py-3 text-slate-900 font-mono focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 outline-none"
                />
                <Button variant="primary" onClick={onCustomBid}>
                  Set Bid
                </Button>
              </div>

              {/* On phones the main actions stay on screen while the team buttons scroll. */}
              <div className="sticky bottom-0 z-20 -mx-4 -mb-4 space-y-2 rounded-b-2xl border-t border-amber-200 bg-white p-3 md:contents">
                <div className="w-full md:order-1">
                  <button
                    type="button"
                    onClick={() => onIncrement(1000)}
                    className="w-full py-3.5 rounded-xl bg-amber-50 border border-amber-300 font-mono font-bold text-amber-900 hover:border-orange-400 hover:bg-amber-100 active:scale-95 transition-all text-center"
                  >
                    +1000 Points
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 md:order-3">
                  <Button
                    variant="primary"
                    size="lg"
                    className="h-12 md:h-14 px-2 sm:px-8 bg-emerald-500 hover:bg-emerald-600 border-none text-white text-lg font-black tracking-wider shadow-md shadow-emerald-500/20"
                    onClick={onSold}
                  >
                    <Gavel className="w-5 h-5 shrink-0 inline mr-2" /> SOLD
                  </Button>
                  <Button
                    variant="secondary"
                    size="lg"
                    className="h-12 md:h-14 px-2 sm:px-8 bg-rose-500 hover:bg-rose-600 text-white border-none font-bold shadow-md shadow-rose-500/20"
                    onClick={onUnsold}
                  >
                    <XCircle className="w-5 h-5 shrink-0 inline mr-2" /> UNSOLD
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
