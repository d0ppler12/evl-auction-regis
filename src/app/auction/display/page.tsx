"use client";
import { useEffect, useState } from "react";
import { subscribeAuctionSync } from "@/lib/auction-realtime";
import { motion, AnimatePresence } from "framer-motion";
import { Tv, Gavel, Clock } from "lucide-react";

export default function AuctionDisplayPage() {
  const [auctionState, setAuctionState] = useState<any>(null);
  const [currentPlayer, setCurrentPlayer] = useState<any>(null);
  const [biddingTeam, setBiddingTeam] = useState<any>(null);
  const [teams, setTeams] = useState<any[]>([]);
  const [allPlayers, setAllPlayers] = useState<any[]>([]);
  const [isSold, setIsSold] = useState(false);
  const [prevState, setPrevState] = useState<any>(null);
  const [connected, setConnected] = useState(true);
  const [timer, setTimer] = useState(30);

  useEffect(() => {
    if (currentPlayer && auctionState?.is_active) {
      setTimer(30);
    }
  }, [
    currentPlayer?.id,
    auctionState?.current_bid,
    auctionState?.current_bid_team_id,
    auctionState?.is_active,
  ]);

  useEffect(() => {
    if (!auctionState?.is_active || !currentPlayer) return;
    const interval = setInterval(() => {
      setTimer((t) => Math.max(0, t - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [auctionState?.is_active, currentPlayer?.id]);

  const getTimerStatus = () => {
    if (timer === 0) return "SOLD!";
    if (timer <= 5) return "FAIR WARNING";
    if (timer <= 12) return "GOING TWICE";
    if (timer <= 20) return "GOING ONCE";
    return "LIVE BIDDING";
  };

  useEffect(() => {
    async function init(eventTimestamp?: number) {
      try {
        const res = await fetch(
          eventTimestamp ? `/api/public/auction?t=${eventTimestamp}` : "/api/public/auction"
        );
        const data = res.ok ? await res.json() : {};
        const t = data.teams || [];
        const p = data.players || [];
        const s = data.auctionState;
        const hasRealTeams = t.length > 0;

        if (hasRealTeams) setTeams(t);
        if (p.length > 0) setAllPlayers(p);

        if (s) {
          setAuctionState(s);
          setPrevState(s);
          if (s.current_player_id) {
            const player = p.find((x: any) => x.id === s.current_player_id);
            if (player) setCurrentPlayer(player);
          }
          if (s.current_bid_team_id && hasRealTeams) {
            setBiddingTeam(t.find((team: any) => team.id === s.current_bid_team_id));
          }
        } else if (!hasRealTeams) {
          setTeams([
            {
              id: "1",
              name: "Spikers Syndicate",
              purse_remaining: 85000,
              total_purse: 100000,
              color_theme: "#0284C7",
            },
            {
              id: "2",
              name: "Net Ninjas",
              purse_remaining: 125000,
              total_purse: 150000,
              color_theme: "#F97316",
            },
          ]);
          setAllPlayers([
            {
              id: "1",
              full_name: "Alice Smith",
              team_id: "1",
              auction_status: "sold",
              sold_price: 15000,
            },
          ]);
          setCurrentPlayer({
            id: "1",
            jersey_number: 10,
            volleyball_experience: "Pro",
            age: 24,
            wing_building: "A Wing",
          });
          setAuctionState({ current_bid: 15000, is_active: true });
          setBiddingTeam({ id: "1", name: "Spikers Syndicate" });
        }
      } catch (err) {
        console.error("Auction display init error:", err);
      }
    }
    init();

    return subscribeAuctionSync({
      setAuctionState: (updater: any) => {
        setAuctionState((prev: any) => {
          const ns = typeof updater === "function" ? updater(prev) : updater;
          if (prev?.is_active && ns && !ns.is_active && ns.current_bid_team_id) {
            setIsSold(true);
            setTimeout(() => setIsSold(false), 4000);
          }
          setPrevState(ns);
          return ns;
        });
      },
      setTeams,
      setPlayers: setAllPlayers,
      setCurrentPlayer,
      onFullSync: init,
      onConnectionChange: setConnected,
    });
  }, []);

  useEffect(() => {
    if (auctionState?.current_bid_team_id && teams.length > 0) {
      setBiddingTeam(
        teams.find((t) => t.id === auctionState.current_bid_team_id)
      );
    } else {
      setBiddingTeam(null);
    }
  }, [auctionState?.current_bid_team_id, teams]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "f") {
        if (!document.fullscreenElement)
          document.documentElement.requestFullscreen();
        else document.exitFullscreen();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  if (!currentPlayer && !auctionState) {
    return (
      <div className="min-h-screen bg-[#FFFBF5] flex flex-col items-center justify-center text-orange-700 relative overflow-hidden">
        <div className="w-16 h-16 border-4 border-amber-100 border-t-orange-600 rounded-full animate-spin mb-6"></div>
        <h1 className="text-2xl font-black tracking-widest uppercase text-orange-700 animate-pulse">
          Connecting to Broadcast Feed...
        </h1>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-[#FFFBF5] to-orange-100/70 text-slate-900 overflow-hidden flex flex-col select-none relative font-sans p-6 justify-between">
      <div className="absolute inset-0 grid-overlay opacity-70 z-0 pointer-events-none" />

      {/* Main Grid: Left Spotlight + Center Space + Right Teams Sidebar */}
      <div className="z-10 flex-grow flex gap-6 items-stretch min-h-0 relative">
        {/* 1. LEFT PANEL: CURRENT PLAYER STUDIO CARD */}
        <div className="w-[34%] max-w-[420px] flex flex-col justify-center">
          <AnimatePresence mode="wait">
            {currentPlayer && (
              <motion.div
                key={currentPlayer.id}
                initial={{ opacity: 0, x: -100 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 100 }}
                transition={{ duration: 0.5, type: "spring", damping: 15 }}
                className="w-full bg-white/95 backdrop-blur-md border-2 border-amber-200 rounded-3xl p-6 flex flex-col justify-between h-[580px] lg:h-[650px] relative shadow-[0_20px_50px_-15px_rgba(234,88,12,0.2)] overflow-hidden"
              >
                <div className="h-2 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-red-600 absolute top-0 left-0" />

                {/* SOLD celebration stamp overlay */}
                <AnimatePresence>
                  {isSold && (
                    <motion.div
                      initial={{ scale: 3, opacity: 0, rotate: -15 }}
                      animate={{ scale: 1, opacity: 1, rotate: -15 }}
                      exit={{ scale: 0, opacity: 0 }}
                      className="absolute inset-0 z-50 flex items-center justify-center bg-white/80 backdrop-blur-sm"
                    >
                      <div className="text-7xl font-black text-emerald-600 border-8 border-emerald-500 px-8 py-2 rounded-2xl bg-white shadow-2xl">
                        SOLD!
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="flex justify-between items-center border-b border-amber-100 pb-3 z-10 pt-1">
                  <span className="text-xs font-black uppercase tracking-[0.2em] text-orange-600">
                    CURRENT PLAYER
                  </span>
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest font-mono">
                    {connected ? "LIVE SYNC" : "RECONNECTING"}
                  </span>
                </div>

                {/* Player Photo Frame */}
                <div className="relative w-full h-[280px] lg:h-[350px] rounded-2xl overflow-hidden border border-amber-200 bg-amber-50 shadow-inner group z-10">
                  {currentPlayer.photo_url &&
                  currentPlayer.photo_url !== "placeholder" ? (
                    <img
                      src={currentPlayer.photo_url}
                      alt=""
                      className="w-full h-full object-cover transform transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full bg-amber-50 flex flex-col items-center justify-center gap-3">
                      <Tv className="w-16 h-16 text-amber-300 animate-pulse" />
                      <span className="text-[10px] text-slate-500 font-bold tracking-widest uppercase">
                        Photo Stream
                      </span>
                    </div>
                  )}
                </div>

                <div className="text-center z-10 space-y-1">
                  <h2 className="text-3xl lg:text-4xl font-black text-slate-900 uppercase tracking-tight leading-none truncate">
                    {currentPlayer.full_name}
                  </h2>
                  <p className="text-xs font-bold text-orange-600 tracking-[0.15em] uppercase">
                    PLAYER · {currentPlayer.wing_building || "A Wing"}
                  </p>
                </div>

                <div className="rounded-xl p-3 border border-amber-200 bg-amber-50/70 text-center z-10">
                  <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block mb-0.5">
                    BASE PRICE
                  </span>
                  <span className="text-xl font-mono font-black text-slate-900 tracking-wider tabular-nums">
                    {currentPlayer.base_price?.toLocaleString() ?? "0"} PTS
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 2. MIDDLE AREA: BOTTOM-BAR DOCK */}
        <div className="flex-1 flex flex-col justify-end items-center relative pb-12">
          <div className="w-full max-w-[820px] h-24 relative bg-white/95 backdrop-blur-md border-2 border-orange-400 rounded-2xl px-8 flex items-center justify-between z-10 shadow-[0_20px_45px_-12px_rgba(234,88,12,0.25)]">
            <div className="flex items-center gap-3 w-[25%]">
              <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center shrink-0">
                <Gavel className="w-5 h-5 text-orange-600 animate-pulse" />
              </div>
              <div className="min-w-0">
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider block">
                  AUCTION
                </span>
                <span className="text-xs font-black uppercase text-orange-700 tracking-widest leading-none">
                  LIVE DRAFT
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 w-[30%] justify-center border-x border-amber-100 px-4 h-12">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center font-black text-sm text-white shrink-0 shadow-sm"
                style={{ backgroundColor: biddingTeam?.color_theme || "#EA580C" }}
              >
                {biddingTeam?.name?.charAt(0).toUpperCase() || "—"}
              </div>
              <div className="min-w-0">
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider block">
                  CURRENTLY BIDDING
                </span>
                <span className="text-base font-black uppercase text-slate-900 truncate block leading-none">
                  {biddingTeam?.name || "— — —"}
                </span>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center w-[25%] pl-4">
              <motion.div
                key={auctionState?.current_bid}
                initial={{ scale: 1.15 }}
                animate={{ scale: 1 }}
                className="text-4xl font-mono font-black text-amber-500 leading-none text-center tabular-nums"
              >
                {auctionState?.current_bid?.toLocaleString() || "0"}
              </motion.div>
              <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider mt-1 block">
                NEXT BID:{" "}
                {(auctionState?.current_bid
                  ? auctionState.current_bid + 1000
                  : 1000
                ).toLocaleString()}
              </span>
            </div>

            <div className="flex items-center gap-3 w-[20%] justify-end border-l border-amber-100 pl-4 h-12">
              <div className="text-right">
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider block">
                  CLOCK
                </span>
                <span
                  className={`text-[10px] font-black uppercase block leading-none tracking-wider ${
                    timer <= 5 && auctionState?.is_active
                      ? "text-red-600 animate-pulse"
                      : "text-amber-600"
                  }`}
                >
                  {getTimerStatus()}
                </span>
              </div>
              <div className="flex items-center justify-center gap-1.5 shrink-0 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg">
                <Clock
                  className={`w-4 h-4 ${
                    timer <= 5 && auctionState?.is_active
                      ? "text-red-600 animate-spin"
                      : "text-orange-600"
                  }`}
                  style={{ animationDuration: "3s" }}
                />
                <span className="font-mono text-lg font-black text-slate-900 tabular-nums leading-none">
                  {String(timer).padStart(2, "0")}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. RIGHT PANEL: FRANCHISE LEADERBOARD */}
        <div className="w-[36%] max-w-[440px] flex flex-col justify-center">
          <div className="w-full bg-white/95 backdrop-blur-md border-2 border-amber-200 rounded-3xl p-6 flex flex-col justify-between h-[580px] lg:h-[650px] relative shadow-[0_20px_50px_-15px_rgba(234,88,12,0.2)] overflow-hidden">
            <div className="h-2 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-red-600 absolute top-0 left-0" />

            <div className="flex justify-between items-center border-b border-amber-100 pb-3 shrink-0 z-10 pt-1">
              <span className="text-xs font-black uppercase tracking-[0.2em] text-orange-600">
                FRANCHISE PURSES
              </span>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest font-mono">
                {teams.length} TEAMS
              </span>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1 z-10">
              {teams.map((team, index) => {
                const isActiveBidder = biddingTeam?.id === team.id;
                const displayedPurse = isActiveBidder
                  ? team.purse_remaining - (auctionState?.current_bid || 0)
                  : team.purse_remaining;
                const totalPurse = team.total_purse || 100000;
                const pursePct = Math.max(
                  0,
                  Math.min(100, (displayedPurse / totalPurse) * 100)
                );
                const squadSize = allPlayers.filter(
                  (p) => p.team_id === team.id && p.auction_status === "sold"
                ).length;

                return (
                  <div
                    key={team.id}
                    className={`relative rounded-2xl border p-3.5 transition-all duration-300 ${
                      isActiveBidder
                        ? "border-orange-500 bg-amber-50 shadow-md scale-[1.02]"
                        : "border-slate-200 bg-white hover:border-amber-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3.5 z-10 w-[60%]">
                        <span className="font-mono text-sm font-black text-slate-400 w-4">
                          {index + 1}
                        </span>
                        <div
                          className="w-10 h-10 rounded-lg flex items-center justify-center font-black text-lg text-white shrink-0 shadow-sm"
                          style={{
                            backgroundColor: team.color_theme || "#EA580C",
                          }}
                        >
                          {team.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-black text-sm text-slate-900 uppercase truncate tracking-tight">
                            {team.name}
                          </h4>
                          <p className="text-[9px] text-slate-500 font-bold tracking-widest uppercase truncate mt-0.5">
                            OWNER: {team.owner_name}
                          </p>
                        </div>
                      </div>

                      <div className="text-right z-10 w-[40%] flex flex-col justify-center border-l border-slate-100 pl-4 h-10">
                        <div className="flex items-baseline justify-between">
                          <span className="text-[8px] text-slate-500 font-bold uppercase">
                            PURSE
                          </span>
                          <span
                            className={`font-mono font-bold text-sm leading-none tabular-nums ${
                              isActiveBidder ? "text-orange-700" : "text-slate-900"
                            }`}
                          >
                            {displayedPurse.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between mt-1">
                          <span className="text-[8px] text-slate-500 font-bold uppercase">
                            SQUAD
                          </span>
                          <span className="font-mono font-black text-xs text-amber-600 leading-none tabular-nums">
                            {squadSize} PL
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Team color purse progress bar */}
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-2.5">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pursePct}%`,
                          backgroundColor: team.color_theme || "#EA580C",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-xl p-3 border border-amber-100 bg-amber-50/70 text-center shrink-0 z-10">
              <span className="text-[9px] font-black text-orange-700 uppercase tracking-widest block">
                EVL ARENA BROADCAST STUDIO
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
