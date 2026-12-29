"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Loader } from "@/components/ui/Loader";
import { X, Trophy, History, Gavel, ImageDown, ChevronRight } from "lucide-react";
import { formatSetScores, swapSetScores } from "@/lib/set-scores";
import Navbar from "@/components/navbar";
import { ShareCardModal } from "@/components/ShareCardModal";
import { fetchCached, getCachedData } from "@/lib/client-cache";
import { getSeasonLabel } from "@/lib/season-label";
import { toFileSlug } from "@/lib/share-card";
import { createSquadPoster } from "@/lib/squad-poster";

const formatDate = (dateString: string) => {
  if (!dateString) return "TBD";
  const [year, month, day] = dateString.split("-");
  if (!year || !month || !day) return dateString;
  return `${day}/${month}/${year}`;
};

const formatTime = (timeStr: string) => {
  if (!timeStr) return "TBD";
  if (timeStr.toLowerCase().includes("am") || timeStr.toLowerCase().includes("pm")) {
    return timeStr;
  }
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (match) {
    let hours = parseInt(match[1]);
    const minutes = match[2];
    if (hours >= 12) {
      const pmHours = hours === 12 ? 12 : hours - 12;
      return `${pmHours.toString().padStart(2, "0")}:${minutes} PM`;
    }
    if (hours >= 1 && hours <= 11) {
      return `${hours.toString().padStart(2, "0")}:${minutes} PM`;
    }
    if (hours === 0) return `12:${minutes} AM`;
  }
  return timeStr;
};

export default function TeamsPage() {
  const initialTeams = getCachedData<any[]>("/api/public/teams");
  const [teams, setTeams] = useState<any[]>(() =>
    Array.isArray(initialTeams) ? initialTeams : []
  );
  const [loading, setLoading] = useState(() => !Array.isArray(initialTeams));

  // The API leaves `players` out until an admin publishes the squads.
  const squadsPublished = teams.some((team) => Array.isArray(team.players));

  const [posterTeam, setPosterTeam] = useState<any>(null);
  const closePoster = useCallback(() => setPosterTeam(null), []);

  const [selectedRecordTeam, setSelectedRecordTeam] = useState<any>(null);
  const [teamRecords, setTeamRecords] = useState<any[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);

  const fetchTeamRecords = async (team: any) => {
    setSelectedRecordTeam(team);
    const cachedFixtures = getCachedData<any[]>("/api/public/fixtures");
    if (Array.isArray(cachedFixtures)) {
      setTeamRecords(
        cachedFixtures.filter((m: any) => m.team_a_id === team.id || m.team_b_id === team.id)
      );
      setLoadingRecords(false);
    } else {
      setLoadingRecords(true);
    }
    try {
      const data = await fetchCached<any[]>("/api/public/fixtures", {
        staleTimeMs: 15_000,
      });
      const matches = (Array.isArray(data) ? data : []).filter(
        (m: any) => m.team_a_id === team.id || m.team_b_id === team.id
      );
      setTeamRecords(matches);
    } catch (err) {
      console.error("Error fetching team records:", err);
    } finally {
      setLoadingRecords(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetchCached<any[]>("/api/public/teams", { staleTimeMs: 30_000 })
      .then((data) => {
        if (active) setTeams(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        console.error("Error fetching teams from database:", err);
        if (active && !Array.isArray(initialTeams)) setTeams([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#FFFBF5] text-slate-900 overflow-x-hidden font-sans selection:bg-amber-300 relative">
      {/* Background Ambient Glows */}
      <div className="fixed top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-amber-300/20 blur-[140px] rounded-full" />
        <div className="absolute top-[20%] right-[-10%] w-[40%] h-[55%] bg-orange-300/20 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] left-[20%] w-[60%] h-[40%] bg-red-200/15 blur-[140px] rounded-full" />
      </div>

      {/* Navbar */}
      <Navbar />

      {/* Main Section */}
      <main className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-20 space-y-12">
        {/* Page Header */}
        <div className="text-center max-w-2xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-50 border border-amber-200 text-orange-700 text-sm font-bold tracking-wider shadow-sm">
            <Trophy className="w-4 h-4 text-amber-500" /> OFFICIAL EVL FRANCHISES
          </div>
          <h1 className="text-4xl md:text-6xl font-black text-slate-900 italic tracking-tighter uppercase leading-none">
            MEET THE <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 pr-1">TEAMS</span>
          </h1>
          <p className="text-base md:text-lg text-slate-600 leading-relaxed">
            {loading
              ? "The official EVL franchises."
              : squadsPublished
              ? "The completed squads of every EVL franchise."
              : "The EVL franchises and their owners. Full squads will appear here once the auction is over."}
          </p>
          <Link
            href="/auction/summary"
            className="evl-gold-btn inline-flex items-center gap-2 px-5 py-3 rounded-xl"
          >
            <Gavel className="w-5 h-5" /> Auction summary
          </Link>
        </div>

        {loading ? (
          <div className="py-20 flex justify-center">
            <Loader />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {teams.map((team) => {
              const teamColor = team.color_theme || "#EA580C";

              return (
                <div
                  key={team.id}
                  className="relative rounded-3xl overflow-hidden bg-white border border-amber-200/80 shadow-[0_12px_32px_-12px_rgba(234,88,12,0.12)] hover:border-orange-300 transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_18px_38px_-12px_rgba(234,88,12,0.2)] group"
                >
                  {/* Top team color accent strip */}
                  <div
                    className="h-2 w-full"
                    style={{ backgroundColor: teamColor }}
                  />

                  {/* Soft tinted header wash */}
                  <div
                    className="h-28 opacity-15 absolute top-0 left-0 w-full pointer-events-none"
                    style={{
                      backgroundImage: `linear-gradient(to bottom, ${teamColor}, transparent)`,
                    }}
                  />

                  <div className="p-8 space-y-6 relative">
                    {/* Header: Logo & Name */}
                    <div className="flex items-center gap-4 relative">
                      <div
                        className="w-16 h-16 rounded-2xl flex items-center justify-center font-black text-2xl transition-transform duration-300 group-hover:scale-105 overflow-hidden shadow-sm shrink-0"
                        style={{
                          backgroundColor: `${teamColor}1A`,
                          border: `2px solid ${teamColor}`,
                          color: teamColor,
                        }}
                      >
                        {team.logo_url ? (
                          <img
                            src={team.logo_url}
                            alt={team.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          team.name.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-2xl font-black text-slate-900 italic tracking-tight uppercase group-hover:text-orange-600 transition-colors truncate">
                          {team.name}
                        </h2>
                        <p className="text-xs font-bold text-slate-500 tracking-wider">
                          OWNER:{" "}
                          <span className="text-slate-800">
                            {team.owner_name}
                          </span>
                        </p>
                      </div>

                      {team.is_playing_owner && (
                        <span className="absolute top-0 right-0 text-[9px] font-black tracking-widest bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded-full uppercase shadow-sm">
                          Playing
                        </span>
                      )}
                    </div>

                    {/* Squad Roster */}
                    {squadsPublished && (
                      <div className="border-t border-slate-100 pt-5 space-y-4">
                        <div className="flex justify-between items-center">
                          <h3 className="text-xs font-black text-slate-500 tracking-widest uppercase">
                            SQUAD ROSTER ({team.players?.length || 0})
                          </h3>
                          <button
                            onClick={() => fetchTeamRecords(team)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-orange-700 text-[10px] font-black transition-colors border border-amber-200 tracking-widest uppercase shadow-sm"
                          >
                            <History className="w-3.5 h-3.5 text-orange-600" />
                            RECORD
                          </button>
                        </div>

                        {team.players && team.players.length > 0 ? (
                          <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                            {team.players.map((player: any) => (
                              <div
                                key={player.id}
                                className="flex justify-between items-center p-3 rounded-xl bg-amber-50/40 border border-amber-100 hover:bg-amber-50 transition-colors"
                              >
                                <div className="flex flex-col">
                                  <span className="text-sm font-bold text-slate-900 leading-tight">
                                    {player.full_name}
                                  </span>
                                  <span className="text-[10px] text-slate-500 font-semibold uppercase">
                                    Player
                                  </span>
                                </div>
                                <span className="text-sm font-bold text-orange-600 font-mono">
                                  {player.sold_price?.toLocaleString()} pts
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-center py-6 px-4 bg-amber-50/40 border border-dashed border-amber-200 rounded-2xl">
                            <p className="text-xs font-semibold text-slate-500">
                              No players in this squad.
                            </p>
                          </div>
                        )}

                        {team.players?.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setPosterTeam(team)}
                            aria-label={`Get the squad poster for ${team.name}`}
                            className="evl-gold-btn w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl"
                          >
                            <ImageDown className="w-5 h-5" /> Squad poster
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {posterTeam && (
        <ShareCardModal
          title="Squad poster"
          alt={`${posterTeam.name} squad: ${posterTeam.players
            .map((p: any) => p.full_name)
            .join(", ")}`}
          fileName={`squad-${toFileSlug(posterTeam.name) || "team"}.jpg`}
          createCard={async () =>
            createSquadPoster({
              teamName: posterTeam.name,
              teamLogoUrl: posterTeam.logo_url,
              teamColor: posterTeam.color_theme,
              ownerName: posterTeam.owner_name,
              isPlayingOwner: posterTeam.is_playing_owner,
              players: posterTeam.players,
              seasonLabel: await getSeasonLabel(),
            })
          }
          onClose={closePoster}
        />
      )}

      {/* Record Modal */}
      <AnimatePresence>
        {selectedRecordTeam && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
              onClick={() => setSelectedRecordTeam(null)}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl bg-white border border-amber-200 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]"
            >
              <div
                className="h-2 w-full"
                style={{ backgroundColor: selectedRecordTeam.color_theme || "#EA580C" }}
              />

              <div className="p-6 md:p-8 flex items-center justify-between border-b border-amber-100 bg-amber-50/50">
                <div className="flex items-center gap-4">
                  {selectedRecordTeam.logo_url ? (
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-white border border-slate-200">
                      <img src={selectedRecordTeam.logo_url} alt="" className="w-full h-full object-cover" />
                    </div>
                  ) : null}
                  <div>
                    <h2 className="text-2xl font-black text-slate-900 italic tracking-tight uppercase">
                      {selectedRecordTeam.name}
                    </h2>
                    <p className="text-sm font-bold text-slate-500 tracking-widest uppercase">
                      Match Record
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedRecordTeam(null)}
                  className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-6 md:p-8 overflow-y-auto space-y-4 bg-[#FFFBF5]">
                {loadingRecords ? (
                  <div className="flex justify-center py-10">
                    <Loader />
                  </div>
                ) : teamRecords.length > 0 ? (
                  <div className="space-y-4">
                    {teamRecords.map((match) => {
                      const isTeamA = match.team_a_id === selectedRecordTeam.id;
                      const opponent = isTeamA ? match.team_b : match.team_a;
                      const mySets = isTeamA ? match.sets_team_a : match.sets_team_b;
                      const oppSets = isTeamA ? match.sets_team_b : match.sets_team_a;

                      let resultClass = "border-slate-200 bg-white";
                      let resultText = "VS";
                      if (match.status === "completed") {
                        if (mySets > oppSets) {
                          resultClass = "border-emerald-200 bg-emerald-50/60";
                          resultText = "WON";
                        } else if (mySets < oppSets) {
                          resultClass = "border-rose-200 bg-rose-50/60";
                          resultText = "LOST";
                        } else {
                          resultClass = "border-amber-200 bg-amber-50/60";
                          resultText = "DRAW";
                        }
                      }

                      return (
                        <Link
                          key={match.id}
                          href={`/match/${match.id}`}
                          prefetch={false}
                          className={`flex items-center gap-3 p-4 rounded-2xl border shadow-sm hover:border-orange-400 transition-colors ${resultClass}`}
                        >
                          <div className="flex flex-1 min-w-0 flex-col gap-1">
                            <span className="text-[10px] font-bold tracking-widest text-slate-500 uppercase">
                              {formatDate(match.match_date)} {match.match_time && `• ${formatTime(match.match_time)}`}
                            </span>
                            <div className="flex items-center gap-3">
                              {opponent?.logo_url && (
                                <img src={opponent.logo_url} alt="" className="w-8 h-8 rounded-lg object-cover bg-white border border-slate-200" />
                              )}
                              <span className="text-lg font-black text-slate-900 uppercase tracking-tight">
                                {opponent?.name || "TBD"}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1">
                            <span
                              className={`text-[10px] font-black tracking-widest uppercase ${
                                match.status === "completed"
                                  ? resultText === "WON"
                                    ? "text-emerald-700"
                                    : resultText === "LOST"
                                    ? "text-rose-700"
                                    : "text-amber-700"
                                  : "text-slate-500"
                              }`}
                            >
                              {match.status === "completed" ? resultText : match.status}
                            </span>
                            {match.status !== "scheduled" && (
                              <div className="flex items-center gap-2 text-xl font-black font-mono tabular-nums">
                                <span className="text-slate-900">{mySets}</span>
                                <span className="text-slate-400 text-sm">-</span>
                                <span className="text-slate-600">{oppSets}</span>
                              </div>
                            )}
                            {match.status !== "scheduled" && match.set_scores?.length > 0 && (
                              <span className="text-xs font-bold font-mono tabular-nums text-slate-600">
                                {formatSetScores(
                                  isTeamA ? match.set_scores : swapSetScores(match.set_scores)
                                )}
                              </span>
                            )}
                          </div>
                          <ChevronRight className="w-5 h-5 shrink-0 text-orange-600" />
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-10 bg-white rounded-2xl border border-dashed border-amber-200">
                    <p className="text-slate-500 font-bold">No matches scheduled yet.</p>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
