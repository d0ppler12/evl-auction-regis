"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Trophy, AlertTriangle } from "lucide-react";
import Navbar from "@/components/navbar";

type Standing = {
  rank: number;
  team_id: string;
  name: string;
  color: string;
  logo_url: string | null;
  played: number;
  won: number;
  lost: number;
  setsWon: number;
  setsLost: number;
  setDiff: number;
  points: number;
  group_name?: string;
};

export default function PointsTablePage() {
  const [standings, setStandings] = useState<Standing[]>([]);
  const [loading, setLoading] = useState(true);
  const [playerSession, setPlayerSession] = useState<any>(null);
  const seasonStarted = standings.some((s) => s.played > 0);

  useEffect(() => {
    async function checkSession() {
      try {
        const res = await fetch("/api/players/me");
        if (res.ok) {
          const data = await res.json();
          setPlayerSession(data.player);
        }
      } catch (e) {
        // ignore
      }
    }
    checkSession();
  }, []);

  useEffect(() => {
    async function fetchStandings() {
      try {
        const res = await fetch("/api/public/standings");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            const normalized: Standing[] = data.map((row: any, idx: number) => {
              const t = row.team || {};
              const setsWon = Number(row.setsWon ?? row.sets_won ?? 0);
              const setsLost = Number(row.setsLost ?? row.sets_lost ?? 0);
              return {
                rank: row.rank ?? idx + 1,
                team_id: row.team_id,
                name: row.name || t.name || "Unknown Team",
                color: row.color || t.color_theme || "#EA580C",
                logo_url: row.logo_url ?? t.logo_url ?? null,
                played: Number(row.played ?? 0),
                won: Number(row.won ?? row.wins ?? 0),
                lost: Number(row.lost ?? row.losses ?? 0),
                setsWon,
                setsLost,
                setDiff: row.setDiff !== undefined ? Number(row.setDiff) : setsWon - setsLost,
                points: Number(row.points ?? 0),
                group_name: row.group_name || t.group_name || "A",
              };
            });
            setStandings(normalized);
          }
        }
      } catch (e) {
        console.error("Failed to fetch standings", e);
      } finally {
        setLoading(false);
      }
    }
    fetchStandings();
  }, []);

  const renderGroupTable = (groupName: string, delay: number) => {
    const rows = standings.filter((s) => s.group_name === groupName);
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-black text-slate-900 italic tracking-wider px-2">
          GROUP {groupName}
        </h2>
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay }}
          className="rounded-3xl border border-amber-200/80 bg-white shadow-[0_12px_32px_-12px_rgba(234,88,12,0.12)] overflow-hidden"
        >
          <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-red-600" />
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-amber-100 bg-amber-50/80 text-slate-700 font-black uppercase text-[10px] sm:text-xs tracking-wider">
                  <th className="py-5 px-6 text-center w-16">Rank</th>
                  <th className="py-5 px-4 min-w-[200px]">Franchise</th>
                  <th className="py-5 px-4 text-center w-20">Played</th>
                  <th className="py-5 px-4 text-center w-20">Won</th>
                  <th className="py-5 px-4 text-center w-20">Lost</th>
                  <th className="py-5 px-4 text-center w-24">Sets Won</th>
                  <th className="py-5 px-4 text-center w-24">Sets Lost</th>
                  <th className="py-5 px-4 text-center w-24">Set Diff</th>
                  <th className="py-5 px-6 text-center w-24 bg-amber-100/80 text-orange-800">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100/60 font-semibold text-sm">
                {loading ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="py-5 px-6 text-center">
                        <span className="inline-flex w-7 h-7 rounded-full bg-amber-100" />
                      </td>
                      <td className="py-5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-amber-100 shrink-0" />
                          <div className="h-4 w-28 rounded bg-slate-200" />
                        </div>
                      </td>
                      <td colSpan={7}></td>
                    </tr>
                  ))
                ) : rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-16 text-center text-slate-500 font-bold tracking-widest text-sm"
                    >
                      NO STANDINGS FOR GROUP {groupName}
                    </td>
                  </tr>
                ) : (
                  rows.map((team, index) => {
                    const teamColor = team.color || "#EA580C";
                    const isPlayoffSpot = index === 0 || index === 1;
                    return (
                      <motion.tr
                        key={team.team_id || team.name}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.3, delay: index * 0.05 }}
                        className={`transition-colors group ${
                          isPlayoffSpot
                            ? "bg-amber-50/75 hover:bg-amber-50"
                            : "hover:bg-orange-50/40"
                        }`}
                      >
                        <td className="py-5 px-6 text-center">
                          {isPlayoffSpot ? (
                            <span className="inline-flex w-7 h-7 rounded-full bg-amber-100 border border-amber-300 text-amber-800 items-center justify-center font-black text-xs">
                              {index + 1}
                            </span>
                          ) : (
                            <span className="inline-flex w-7 h-7 rounded-full bg-slate-100 text-slate-700 items-center justify-center font-bold text-xs">
                              {index + 1}
                            </span>
                          )}
                        </td>
                        <td className="py-5 px-4">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-9 h-9 rounded-lg flex items-center justify-center font-black text-sm overflow-hidden shrink-0"
                              style={{
                                backgroundColor: `${teamColor}1A`,
                                border: `1.5px solid ${teamColor}`,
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
                                (team.name || "?").charAt(0)
                              )}
                            </div>
                            <span className="font-bold text-slate-900 text-base group-hover:text-orange-600 transition-colors">
                              {team.name}
                            </span>
                          </div>
                        </td>
                        <td className="py-5 px-4 text-center font-mono tabular-nums text-slate-700">
                          {team.played}
                        </td>
                        <td className="py-5 px-4 text-center font-mono tabular-nums text-emerald-600 font-bold">
                          {team.won}
                        </td>
                        <td className="py-5 px-4 text-center font-mono tabular-nums text-red-600 font-bold">
                          {team.lost}
                        </td>
                        <td className="py-5 px-4 text-center font-mono tabular-nums text-slate-600">
                          {team.setsWon}
                        </td>
                        <td className="py-5 px-4 text-center font-mono tabular-nums text-slate-600">
                          {team.setsLost}
                        </td>
                        <td
                          className={`py-5 px-4 text-center font-mono tabular-nums font-bold ${
                            team.setDiff > 0
                              ? "text-emerald-600"
                              : team.setDiff < 0
                              ? "text-red-600"
                              : "text-slate-500"
                          }`}
                        >
                          {team.setDiff > 0 ? `+${team.setDiff}` : team.setDiff}
                        </td>
                        <td className="py-5 px-6 text-center font-mono tabular-nums text-base font-black text-orange-700 bg-amber-50/70">
                          {team.points}
                        </td>
                      </motion.tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </motion.div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#FFFBF5] text-slate-900 overflow-x-hidden font-sans selection:bg-amber-300 relative">
      {/* Background Ambient Glows */}
      <div className="fixed top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
        <div className="absolute top-[-10%] right-[-10%] w-[55%] h-[55%] bg-amber-300/20 blur-[140px] rounded-full" />
        <div className="absolute top-[30%] left-[-10%] w-[45%] h-[55%] bg-orange-300/20 blur-[130px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[10%] w-[50%] h-[50%] bg-red-200/20 blur-[140px] rounded-full" />
      </div>

      {/* Navbar */}
      <Navbar />

      {/* Main Section */}
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-20 space-y-10">
        {/* Banner: Season Hasn't Started Yet */}
        {!loading && !seasonStarted && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="relative bg-amber-50 border border-amber-200 rounded-3xl p-6 md:p-8 flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left shadow-sm overflow-hidden"
          >
            <div className="w-14 h-14 bg-amber-100 border border-amber-300 rounded-2xl flex items-center justify-center text-amber-600 shrink-0">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div className="space-y-1.5 z-10">
              <h3 className="text-lg font-black text-amber-800 uppercase tracking-wide">
                SEASON STANDINGS PENDING
              </h3>
              <p className="text-sm text-slate-700 leading-relaxed font-medium">
                The season hasn&apos;t started yet. Match schedules and points table statistics will update automatically here once the auction concludes and tournament play begins. Check back soon!
              </p>
            </div>
          </motion.div>
        )}

        {/* Page Header */}
        <div className="text-center max-w-xl mx-auto space-y-4 pt-4">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-50 border border-amber-200 text-orange-700 text-sm font-bold tracking-wider shadow-sm">
            <Trophy className="w-4 h-4 text-amber-500" /> LEAGUE STANDINGS
          </div>
          <h1 className="text-4xl md:text-6xl font-black text-slate-900 italic tracking-tighter uppercase leading-none">
            POINTS <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 pr-1">TABLE</span>
          </h1>
          <p className="text-sm md:text-base text-slate-600 leading-relaxed">
            Track live team wins, losses, set differences, and overall points standing throughout the tournament.
          </p>
        </div>

        {/* Points Table - Group A */}
        {renderGroupTable("A", 0.2)}

        {/* Points Table - Group B */}
        {renderGroupTable("B", 0.3)}
      </main>
    </div>
  );
}
