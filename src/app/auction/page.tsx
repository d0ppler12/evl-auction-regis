"use client";
import { useEffect, useState, useRef } from "react";
import { subscribeAuctionSync } from "@/lib/auction-realtime";
import { motion, AnimatePresence } from "framer-motion";

export default function AuctionPage() {
  const [auctionState, setAuctionState] = useState<any>(null);
  const [currentPlayer, setCurrentPlayer] = useState<any>(null);
  const [biddingTeam, setBiddingTeam] = useState<any>(null);
  const [teams, setTeams] = useState<any[]>([]);
  const [allPlayers, setAllPlayers] = useState<any[]>([]);
  const [animationOverlay, setAnimationOverlay] = useState<
    "sold" | "unsold" | null
  >(null);
  const prevStateRef = useRef<any>(null);
  const [bidHistory, setBidHistory] = useState<any[]>([]);

  useEffect(() => {
    async function init(eventTimestamp?: number) {
      try {
        const res = await fetch(
          eventTimestamp ? `/api/public/auction?t=${eventTimestamp}` : "/api/public/auction"
        );
        if (!res.ok) return;
        const data = await res.json();
        const t = data.teams || [];
        const p = data.players || [];
        const s = data.auctionState;

        setTeams(t);
        setAllPlayers(p);

        if (s) {
          setAuctionState(s);
          prevStateRef.current = s;
          if (s.current_player_id) {
            const pl = p.find((x: any) => x.id === s.current_player_id);
            if (pl) setCurrentPlayer(pl);
          }
          if (s.current_bid_team_id) {
            const team = t.find((x: any) => x.id === s.current_bid_team_id);
            setBiddingTeam(team);
          }
        }
      } catch (err) {
        console.error("Auction init error:", err);
      }
    }
    init();

    return subscribeAuctionSync({
      setAuctionState,
      setTeams,
      setPlayers: setAllPlayers,
      setCurrentPlayer,
      onFullSync: init,
    });
  }, []);

  useEffect(() => {
    if (!auctionState) return;
    const prev = prevStateRef.current;

    if (
      prev?.is_active &&
      !auctionState.is_active &&
      auctionState.current_bid_team_id
    ) {
      setAnimationOverlay("sold");
      setTimeout(() => setAnimationOverlay(null), 1000);
    } else if (
      prev?.is_active &&
      !auctionState.is_active &&
      !auctionState.current_bid_team_id
    ) {
      setAnimationOverlay("unsold");
      setTimeout(() => setAnimationOverlay(null), 1000);
    }

    if (auctionState.current_player_id !== prev?.current_player_id) {
      setBidHistory([]);
    } else if (auctionState.current_bid && auctionState.current_bid_team_id) {
      setBidHistory((h) => {
        const newBid = {
          amount: auctionState.current_bid,
          teamId: auctionState.current_bid_team_id,
        };

        if (h.length > 0 && h[0].teamId === newBid.teamId) {
          if (h[0].amount === newBid.amount) return h;
          const newHistory = [...h];
          newHistory[0] = newBid;
          return newHistory;
        }

        return [newBid, ...h].slice(0, 3);
      });
    }

    prevStateRef.current = auctionState;
  }, [auctionState]);

  useEffect(() => {
    if (auctionState?.current_bid_team_id && teams.length > 0) {
      const team = teams.find((t) => t.id === auctionState.current_bid_team_id);
      setBiddingTeam(team);
    } else if (!auctionState?.current_bid_team_id) {
      setBiddingTeam(null);
    }
  }, [auctionState?.current_bid_team_id, teams]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "f") {
        if (!document.fullscreenElement)
          document.documentElement.requestFullscreen();
        else document.exitFullscreen();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (!auctionState && teams.length === 0 && allPlayers.length === 0) {
    return (
      <div className="min-h-screen bg-[#FFFBF5] flex items-center justify-center text-orange-700 text-2xl font-black uppercase tracking-[0.3em]">
        <div className="animate-pulse flex flex-col items-center gap-6">
          <div className="w-16 h-16 border-4 border-amber-100 border-t-orange-600 rounded-full animate-spin" />
          Initializing Broadcast...
        </div>
      </div>
    );
  }

  const isPlayerDone =
    currentPlayer?.auction_status === "sold" ||
    currentPlayer?.auction_status === "unsold";

  return (
    <div className="min-h-screen md:h-screen bg-gradient-to-br from-amber-50 via-[#FFFBF5] to-orange-50/70 text-slate-900 overflow-x-hidden md:overflow-hidden flex flex-col font-sans relative">
      {/* Header */}
      <header className="z-20 w-full px-4 md:px-8 pt-4 pb-2 flex flex-row items-center justify-between relative shrink-0">
        <div className="flex-1 flex justify-start items-center">
          <div className="w-12 h-12 md:w-16 md:h-16 bg-white border-2 border-amber-300 rounded-full flex items-center justify-center shadow-md z-30 overflow-hidden shrink-0 p-1">
            <img
              src="/evl-logo.png"
              alt="EVL"
              className="w-full h-full object-contain"
            />
          </div>
        </div>

        <div className="flex-none flex justify-center px-2 md:px-4">
          <h1 className="text-3xl md:text-5xl font-black uppercase tracking-widest text-slate-900 leading-tight text-center whitespace-nowrap italic">
            EVL AUCTION <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 pr-1">ARENA</span>
          </h1>
        </div>

        <div className="flex-1 flex justify-end items-center">
          {auctionState?.is_active ? (
            <div className="flex items-center gap-3 bg-red-600 text-white px-5 py-2 rounded-full shadow-md shadow-red-600/25">
              <span className="w-3 h-3 bg-white rounded-full animate-pulse" />
              <span className="font-black text-sm uppercase tracking-[0.2em]">
                LIVE <span className="opacity-85 ml-1">00:24</span>
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-3 bg-white border border-slate-200 px-5 py-2 rounded-full shadow-sm">
              <span className="text-slate-600 font-black text-sm uppercase tracking-[0.2em]">
                PAUSED
              </span>
            </div>
          )}
        </div>
      </header>

      {/* Main Container - 3 Column Grid */}
      <main className="z-10 flex-1 w-full max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8 relative min-h-0 py-4 flex flex-col items-center">
        <AnimatePresence mode="wait">
          {currentPlayer && !isPlayerDone ? (
            <motion.div
              key={currentPlayer.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              transition={{ duration: 0.4 }}
              className="w-full h-auto lg:h-full grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-6 lg:gap-4 items-start justify-center pb-24 md:pb-0"
            >
              {/* LEFT COLUMN - PLAYER INFO */}
              <div className="flex flex-col gap-4 relative w-full lg:max-w-md ml-auto">
                <div
                  className="absolute -left-2 top-0 bottom-0 w-1.5 rounded-full z-10"
                  style={{
                    backgroundColor: biddingTeam
                      ? biddingTeam.color_theme || "#EA580C"
                      : "#EA580C",
                  }}
                />

                <div className="bg-white border border-amber-200 p-6 rounded-2xl relative overflow-hidden shadow-[0_12px_30px_-10px_rgba(234,88,12,0.15)]">
                  <div className="absolute -right-4 -bottom-4 text-[150px] leading-none font-black text-orange-900/[0.04] pointer-events-none select-none">
                    {currentPlayer.jersey_number || ""}
                  </div>

                  <h2 className="text-orange-600 text-xs font-black uppercase tracking-[0.3em] border-b border-amber-100 pb-2 mb-4">
                    Player Info
                  </h2>

                  <h1 className="text-3xl lg:text-5xl font-black text-slate-900 uppercase mb-4 leading-tight tracking-tight">
                    {currentPlayer.full_name}
                  </h1>

                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <p className="text-amber-600 text-xs font-bold uppercase tracking-widest mb-1">
                        Jersey No.
                      </p>
                      <p className="text-3xl font-black text-slate-900">
                        {currentPlayer.jersey_number || "--"}
                      </p>
                    </div>
                    <div>
                      <p className="text-amber-600 text-xs font-bold uppercase tracking-widest mb-1">
                        Age
                      </p>
                      <p className="text-3xl font-black text-slate-900">
                        {currentPlayer.age || "--"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-amber-200 p-6 rounded-2xl shadow-[0_12px_30px_-10px_rgba(234,88,12,0.12)] h-fit">
                  <h2 className="text-orange-600 text-xs font-black uppercase tracking-[0.3em] border-b border-amber-100 pb-2 mb-3">
                    Volleyball Experience
                  </h2>
                  <p className="text-slate-700 text-sm leading-relaxed whitespace-pre-wrap font-medium">
                    {currentPlayer.volleyball_experience ||
                      currentPlayer.previous_tournament_experience ||
                      "No prior tournament experience listed."}
                  </p>
                </div>
              </div>

              {/* CENTER COLUMN - PHOTO */}
              <div className="flex flex-col items-center justify-start gap-3 w-full max-w-[350px] shrink-0 mx-auto">
                <div className="relative flex justify-center">
                  <div
                    className="w-[320px] h-[368px] lg:w-[350px] lg:h-[402px] bg-gradient-to-br from-amber-400 via-orange-500 to-red-600 p-1.5 shadow-xl transition-all duration-300"
                    style={{
                      clipPath:
                        "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)",
                    }}
                  >
                    <div
                      className="w-full h-full bg-white overflow-hidden flex items-center justify-center relative"
                      style={{
                        clipPath:
                          "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)",
                      }}
                    >
                      {currentPlayer.photo_url &&
                      currentPlayer.photo_url !== "placeholder" ? (
                        <img
                          src={currentPlayer.photo_url}
                          alt=""
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <div className="text-amber-200 text-7xl font-black">
                          EVL
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN - BIDDING */}
              <div className="flex flex-col gap-4 w-full lg:max-w-md mr-auto">
                <div className="bg-white border border-amber-200 p-5 rounded-2xl flex justify-between items-center shadow-sm">
                  <span className="text-orange-600 text-sm font-bold uppercase tracking-widest">
                    Base Price
                  </span>
                  <span className="text-slate-900 font-mono font-black text-2xl tabular-nums">
                    ₹ {currentPlayer.base_price?.toLocaleString() || "0"}
                  </span>
                </div>

                <div className="bg-white border-2 border-orange-400 p-6 lg:p-8 rounded-2xl shadow-[0_20px_40px_-15px_rgba(234,88,12,0.22)] flex flex-col items-center">
                  <p className="text-orange-600 text-sm font-black uppercase tracking-[0.4em] mb-2">
                    Current Bid
                  </p>
                  <motion.div
                    key={auctionState?.current_bid}
                    initial={{ scale: 1.15 }}
                    animate={{ scale: 1 }}
                    className="text-6xl lg:text-7xl font-mono font-black text-amber-500 mb-8 tabular-nums"
                  >
                    <span className="text-orange-600 mr-2">₹</span>
                    {auctionState?.current_bid?.toLocaleString() || "0"}
                  </motion.div>

                  <div className="w-full bg-amber-50/70 rounded-xl p-5 flex flex-col items-center border border-amber-200 relative overflow-hidden">
                    <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.3em] mb-4">
                      Leading Team
                    </p>

                    {biddingTeam ? (
                      <div className="flex flex-col items-center w-full z-10">
                        {biddingTeam.logo_url && (
                          <img
                            src={biddingTeam.logo_url}
                            className="h-20 object-contain mb-3 drop-shadow-sm"
                            alt=""
                          />
                        )}
                        <p
                          className="text-3xl font-black uppercase tracking-wider text-center"
                          style={{ color: biddingTeam.color_theme || "#111827" }}
                        >
                          {biddingTeam.name}
                        </p>

                        <div className="w-full h-px bg-amber-200 my-4" />

                        <div className="flex justify-between items-center w-full px-2">
                          <span className="text-slate-500 text-xs font-bold uppercase tracking-widest">
                            Remaining Purse
                          </span>
                          <span className="text-orange-600 font-mono font-black text-xl tabular-nums">
                            ₹{" "}
                            {(
                              biddingTeam.purse_remaining -
                              (auctionState?.current_bid || 0)
                            ).toLocaleString()}
                          </span>
                        </div>
                        {biddingTeam.total_purse > 0 && (
                          <div className="w-full h-2 bg-white rounded-full overflow-hidden mt-3 border border-amber-200">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.max(
                                  0,
                                  Math.min(
                                    100,
                                    ((biddingTeam.purse_remaining -
                                      (auctionState?.current_bid || 0)) /
                                      biddingTeam.total_purse) *
                                      100
                                  )
                                )}%`,
                                backgroundColor:
                                  biddingTeam.color_theme || "#EA580C",
                              }}
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center py-8 z-10">
                        <span className="w-10 h-10 rounded-full border-2 border-dashed border-orange-400 animate-spin mb-4" />
                        <p className="text-sm font-black text-orange-700 uppercase tracking-widest">
                          AWAITING BID...
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bid History Mini Feed */}
                <div className="w-full bg-white border border-amber-200 rounded-2xl p-5 shadow-sm">
                  <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em] border-b border-slate-100 pb-2 mb-3">
                    Recent Bids
                  </p>
                  <div className="flex flex-col gap-2 overflow-hidden h-[90px]">
                    {bidHistory.length > 0 ? (
                      bidHistory
                        .filter(
                          (bid, idx, arr) =>
                            idx === 0 || bid.teamId !== arr[idx - 1].teamId
                        )
                        .slice(0, 3)
                        .map((bid, idx) => {
                          const team = teams.find((t) => t.id === bid.teamId);
                          return (
                            <div
                              key={idx}
                              className="flex justify-between items-center text-sm animate-fade-in-up"
                            >
                              <span className="text-slate-800 font-bold truncate w-40 flex items-center gap-2">
                                {team?.logo_url && (
                                  <img
                                    src={team.logo_url}
                                    className="h-5 w-5 object-contain"
                                    alt=""
                                  />
                                )}
                                {team?.name || "Unknown Team"}
                              </span>
                              <span className="font-mono font-bold text-orange-700 tabular-nums">
                                ₹ {bid.amount.toLocaleString()}
                              </span>
                            </div>
                          );
                        })
                    ) : (
                      <div className="text-sm text-slate-400 italic text-center py-2">
                        No bids yet
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="waiting"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 w-full flex items-center justify-center pointer-events-none text-slate-500 font-black uppercase tracking-[0.25em] text-xl"
            >
              WAITING FOR NEXT PLAYER...
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* SOLD Overlay */}
      <AnimatePresence>
        {animationOverlay === "sold" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white/90 backdrop-blur-md pointer-events-none"
          >
            <div className="absolute inset-0 overflow-hidden flex items-center justify-center">
              {Array.from({ length: 100 }).map((_, i) => {
                const angle = Math.random() * Math.PI * 2;
                const distance = 30 + Math.random() * 80;
                const tx = Math.cos(angle) * distance;
                const ty = Math.sin(angle) * distance;
                const color = [
                  "#f59e0b",
                  "#0284c7",
                  "#10b981",
                  "#f97316",
                  "#fb7185",
                  "#38bdf8",
                ][Math.floor(Math.random() * 6)];
                const size = Math.random() * 10 + 5;
                return (
                  <div
                    key={i}
                    className="absolute rounded-full confetti-particle"
                    style={
                      {
                        width: size,
                        height: size,
                        backgroundColor: color,
                        "--tx": `${tx}vw`,
                        "--ty": `${ty}vh`,
                        animationDelay: `${Math.random() * 0.2}s`,
                      } as any
                    }
                  />
                );
              })}
            </div>

            <div className="flex flex-col items-center justify-center z-10">
              <div className="text-7xl md:text-[150px] font-black text-emerald-500 uppercase tracking-widest leading-none mb-6 animate-sold-scale drop-shadow-md">
                SOLD!
              </div>

              <div
                className="flex flex-col items-center gap-6 animate-fade-in-up"
                style={{
                  animationDelay: "0.2s",
                  opacity: 0,
                  animationFillMode: "forwards",
                }}
              >
                <div className="text-3xl md:text-5xl font-black text-orange-600 uppercase tracking-widest">
                  TO
                </div>

                {biddingTeam && (
                  <div
                    className="flex items-center justify-center gap-4 bg-white border-4 rounded-3xl px-12 py-6 overflow-hidden relative shadow-2xl animate-sold-pulse"
                    style={
                      {
                        borderColor: biddingTeam.color_theme || "#10b981",
                        "--team-color": biddingTeam.color_theme || "#10b981",
                      } as any
                    }
                  >
                    {biddingTeam.logo_url && (
                      <img
                        src={biddingTeam.logo_url}
                        className="h-16 object-contain z-10"
                        alt=""
                      />
                    )}
                    <span className="text-5xl font-black text-slate-900 uppercase tracking-wider z-10">
                      {biddingTeam.name}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* UNSOLD Overlay */}
        {animationOverlay === "unsold" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white/90 backdrop-blur-md pointer-events-none"
          >
            <div className="relative w-full max-w-4xl flex flex-col items-center justify-center">
              <motion.div
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: [0, 1, 0] }}
                transition={{
                  duration: 1.2,
                  times: [0, 0.5, 1],
                  ease: "easeInOut",
                }}
                className="absolute top-[45%] -translate-y-1/2 h-[2px] w-3/4 bg-gradient-to-r from-transparent via-rose-400 to-transparent z-0"
              />

              <motion.div
                initial={{ opacity: 0, filter: "blur(10px)", scale: 0.95 }}
                animate={{ opacity: 1, filter: "blur(0px)", scale: 1 }}
                transition={{ duration: 0.8, delay: 0.4, ease: "easeOut" }}
                className="flex flex-col items-center justify-center z-10"
              >
                <div className="text-6xl md:text-8xl font-black text-rose-500 uppercase tracking-[0.4em] leading-none">
                  UNSOLD
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sponsor Strip */}
      <div className="w-full bg-white border-t border-amber-200 py-3 px-6 flex flex-col md:flex-row justify-center items-center gap-4 md:gap-10 z-10 shrink-0 shadow-sm">
        <span className="text-xs md:text-sm text-slate-500 font-bold uppercase tracking-[0.3em] mb-1 md:mb-0">
          Sponsored by:
        </span>

        <div className="flex items-center gap-8 md:gap-14 bg-amber-50/60 px-8 py-2.5 rounded-full border border-amber-100">
          <img
            src="/wendys_logo.png"
            alt="Wendy's"
            className="h-[36px] md:h-[64px] w-auto object-contain"
          />
          <div className="h-8 w-px bg-amber-200" />
          <img
            src="/enser_logo.png"
            alt="Enser"
            className="h-[32px] md:h-[60px] w-auto object-contain"
          />
          <div className="h-8 w-px bg-amber-200" />
          <img
            src="/namhra_logo.png"
            alt="Namhra"
            className="h-[32px] md:h-[60px] w-auto object-contain"
          />
        </div>
      </div>

      {/* Bottom Ticker */}
      <footer className="z-20 h-11 bg-slate-900 border-t-2 border-amber-400 flex items-center overflow-hidden shrink-0 sticky bottom-0 w-full">
        <div className="absolute left-0 top-0 bottom-0 w-24 bg-gradient-to-r from-slate-900 to-transparent z-10" />
        <div className="absolute right-0 top-0 bottom-0 w-24 bg-gradient-to-l from-slate-900 to-transparent z-10" />

        <div className="flex animate-marquee whitespace-nowrap items-center h-full">
          {teams.length === 0 ? (
            <span className="px-8 text-slate-400 text-xs uppercase font-bold tracking-widest">
              No teams loaded
            </span>
          ) : (
            [...teams, ...teams, ...teams, ...teams, ...teams].map(
              (team, idx) => {
                const isLeading = biddingTeam?.id === team.id;
                const displayedPurse = isLeading
                  ? team.purse_remaining - (auctionState?.current_bid || 0)
                  : team.purse_remaining;

                return (
                  <div
                    key={`${team.id}-${idx}`}
                    className="flex items-center px-8 border-r border-white/10"
                  >
                    {team.logo_url && (
                      <img
                        src={team.logo_url}
                        className="h-6 mr-3 object-contain"
                        alt=""
                      />
                    )}
                    <span
                      className={`text-sm font-bold uppercase tracking-widest mr-4 ${
                        idx % 2 === 0 ? "text-amber-400" : "text-slate-200"
                      }`}
                    >
                      {team.name}
                    </span>
                    <span className="text-[10px] text-slate-400 mr-2 uppercase tracking-widest">
                      Purse
                    </span>
                    <span
                      className={`font-mono font-black text-sm ${
                        isLeading ? "text-amber-400" : "text-white"
                      }`}
                    >
                      {displayedPurse.toLocaleString()}
                    </span>
                  </div>
                );
              }
            )
          )}
        </div>
      </footer>

      <style>{`
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-marquee {
          animation: marquee 50s linear infinite;
          width: fit-content;
        }
        @keyframes fade-in-up {
          0% { opacity: 0; transform: translateY(10px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in-up {
          animation: fade-in-up 0.2s ease-out forwards;
        }
        @keyframes confetti-explode {
          0% { transform: translate(0, 0) scale(0); opacity: 1; }
          80% { opacity: 1; }
          100% { transform: translate(var(--tx), var(--ty)) scale(1); opacity: 0; }
        }
        .confetti-particle {
          animation: confetti-explode 1s ease-out forwards;
        }
        @keyframes sold-scale {
          0% { transform: scale(0); opacity: 0; }
          60% { transform: scale(1.2); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        .animate-sold-scale {
          animation: sold-scale 0.3s ease-out forwards;
        }
        @keyframes sold-pulse {
          0% { transform: scale(1); }
          50% { transform: scale(1.04); }
          100% { transform: scale(1); }
        }
        .animate-sold-pulse {
          animation: sold-pulse 0.5s ease-in-out infinite;
          animation-delay: 0.3s;
        }
      `}</style>
    </div>
  );
}
