"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Calendar, ChevronRight, Clock, Trophy, PlayCircle } from "lucide-react";
import Navbar from "@/components/navbar";
import Image from "next/image";
import AlertsButton from "@/components/alerts/AlertsButton";
import Link from "next/link";
import AddToCalendarLink from "@/components/fixtures/AddToCalendarLink";
import DayResultsButton from "@/components/fixtures/DayResultsButton";
import ShareResultButton from "@/components/fixtures/ShareResultButton";
import { fetchCached, getCachedData } from "@/lib/client-cache";
import { formatSetScores, type SetScore } from "@/lib/set-scores";
import { getScorePollDelay, usePolling } from "@/lib/use-polling";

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

type Team = {
  id: string;
  name: string;
  logo_url: string | null;
  color_theme: string | null;
};

type Match = {
  id: string;
  team_a: Team;
  team_b: Team;
  match_date: string;
  match_time: string;
  venue: string;
  status: string;
  sets_team_a: number;
  sets_team_b: number;
  set_scores?: SetScore[];
  points_team_a: number;
  points_team_b: number;
  current_set?: number;
  match_type: string;
  bracket_round: string | null;
};

const sortFixturesList = (data: Match[]) => {
  if (!Array.isArray(data)) return [];
  return [...data].sort((a, b) => {
    const timeA = formatTime(a.match_time || "00:00");
    const timeB = formatTime(b.match_time || "00:00");
    const dateA = new Date(`${a.match_date} ${timeA}`);
    const dateB = new Date(`${b.match_date} ${timeB}`);
    if (!isNaN(dateA.getTime()) && !isNaN(dateB.getTime())) {
      return dateA.getTime() - dateB.getTime();
    }
    if (a.match_date !== b.match_date) {
      return (a.match_date || "").localeCompare(b.match_date || "");
    }
    return timeA.localeCompare(timeB);
  });
};

function MatchCard({ m }: { m: Match }) {
  const isCompleted = m.status === "completed";
  const teamAColor = m.team_a?.color_theme || "#EA580C";
  const teamBColor = m.team_b?.color_theme || "#F59E0B";

  return (
    <div className="bg-white border border-amber-200/80 rounded-2xl p-5 shadow-[0_12px_32px_-12px_rgba(234,88,12,0.12)] relative overflow-hidden group hover:border-orange-400 hover:shadow-[0_16px_32px_-12px_rgba(234,88,12,0.2)] transition-all">
      {/* Top bar info */}
      <div className="flex justify-between items-center mb-6">
        <div className="flex gap-2.5 text-xs font-bold text-slate-600">
          <span className="flex items-center gap-1 bg-amber-50 border border-amber-200/70 px-2.5 py-1 rounded-md text-amber-900">
            <Calendar className="w-3.5 h-3.5 text-orange-600" /> {formatDate(m.match_date)}
          </span>
          <span className="flex items-center gap-1 bg-orange-50 border border-orange-200/70 px-2.5 py-1 rounded-md text-orange-900">
            <Clock className="w-3.5 h-3.5 text-orange-600" /> {formatTime(m.match_time)}
          </span>
        </div>
        {m.match_type === "knockout" && (
          <span className="px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest bg-amber-100 text-amber-800 border border-amber-300">
            {m.bracket_round?.replace("_", " ")}
          </span>
        )}
      </div>

      {/* Teams Matchup */}
      <div className="flex items-center justify-between">
        {/* Team A */}
        <div className="flex flex-col items-center gap-3 w-[40%] text-center">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center font-black text-2xl overflow-hidden shadow-sm"
            style={{
              backgroundColor: `${teamAColor}15`,
              border: `2px solid ${teamAColor}`,
              color: teamAColor,
            }}
          >
            {m.team_a?.logo_url ? (
              <div className="relative w-full h-full">
                <Image
                  src={m.team_a.logo_url}
                  alt={m.team_a.name}
                  fill
                  className="object-cover"
                  sizes="64px"
                />
              </div>
            ) : (
              m.team_a?.name?.charAt(0) || "?"
            )}
          </div>
          <h3 className="font-bold text-slate-900 leading-tight">
            {m.team_a?.name || "TBD"}
          </h3>
        </div>

        {/* VS or Score */}
        <div className="flex flex-col items-center justify-center w-[20%]">
          {isCompleted ? (
            <div className="flex items-center gap-2 text-2xl font-black font-mono tabular-nums">
              <span
                className={
                  m.sets_team_a > m.sets_team_b
                    ? "text-emerald-600"
                    : "text-slate-400"
                }
              >
                {m.sets_team_a}
              </span>
              <span className="text-slate-300">-</span>
              <span
                className={
                  m.sets_team_b > m.sets_team_a
                    ? "text-emerald-600"
                    : "text-slate-400"
                }
              >
                {m.sets_team_b}
              </span>
            </div>
          ) : (
            <span className="text-xs font-black text-orange-700 bg-orange-50 border border-orange-200 px-2.5 py-1 rounded-lg italic">
              VS
            </span>
          )}
        </div>

        {/* Team B */}
        <div className="flex flex-col items-center gap-3 w-[40%] text-center">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center font-black text-2xl overflow-hidden shadow-sm"
            style={{
              backgroundColor: `${teamBColor}15`,
              border: `2px solid ${teamBColor}`,
              color: teamBColor,
            }}
          >
            {m.team_b?.logo_url ? (
              <div className="relative w-full h-full">
                <Image
                  src={m.team_b.logo_url}
                  alt={m.team_b.name}
                  fill
                  className="object-cover"
                  sizes="64px"
                />
              </div>
            ) : (
              m.team_b?.name?.charAt(0) || "?"
            )}
          </div>
          <h3 className="font-bold text-slate-900 leading-tight">
            {m.team_b?.name || "TBD"}
          </h3>
        </div>
      </div>

      {isCompleted && Boolean(m.set_scores?.length) && (
        <p className="mt-5 pt-3 border-t border-amber-100 text-center text-sm font-bold font-mono tabular-nums text-slate-600">
          {formatSetScores(m.set_scores)}
        </p>
      )}

      <div className="mt-5 grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
        <Link
          href={`/match/${m.id}`}
          prefetch={false}
          className="min-h-11 flex items-center justify-center gap-1 rounded-xl bg-slate-900 hover:bg-slate-800 text-sm font-bold text-white transition-colors"
        >
          View match <ChevronRight className="w-4 h-4" />
        </Link>
        {m.status === "scheduled" && <AddToCalendarLink match={m} />}
        {isCompleted && <ShareResultButton match={{ ...m, date: m.match_date }} />}
      </div>
    </div>
  );
}

export default function FixturesPage() {
  const initialFixtures = getCachedData<Match[]>("/api/public/fixtures");
  const [matches, setMatches] = useState<Match[]>(() =>
    sortFixturesList(initialFixtures ?? [])
  );
  const [loading, setLoading] = useState(() => !Array.isArray(initialFixtures));
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const [showAllCompleted, setShowAllCompleted] = useState(false);

  const activeRef = useRef(true);

  const loadFixtures = useCallback((staleTimeMs: number) => {
    fetchCached<Match[]>("/api/public/fixtures", { staleTimeMs })
      .then((data) => {
        if (activeRef.current && Array.isArray(data)) {
          setMatches(sortFixturesList(data));
        }
      })
      .catch((err) => {
        console.error("Failed to fetch fixtures:", err);
      })
      .finally(() => {
        if (activeRef.current) setLoading(false);
      });
  }, []);

  useEffect(() => {
    activeRef.current = true;
    loadFixtures(15_000);
    return () => {
      activeRef.current = false;
    };
  }, [loadFixtures]);

  const hasLiveMatch = matches.some((m) => m.status === "live");
  usePolling(() => loadFixtures(5_000), getScorePollDelay(matches, hasLiveMatch));

  const {
    liveMatch,
    upcomingMatches,
    completedMatches,
    quarterFinals,
    semiFinals,
    finals,
  } = useMemo(() => {
    const live = matches.find((m) => m.status === "live");
    const upcoming = matches.filter((m) => m.status === "scheduled");
    const completed = matches.filter((m) => m.status === "completed").reverse();
    const knockout = matches.filter((m) => m.match_type === "knockout");
    return {
      liveMatch: live,
      upcomingMatches: upcoming,
      completedMatches: completed,
      knockoutMatches: knockout,
      quarterFinals: knockout.filter((m) => m.bracket_round === "quarter_final"),
      semiFinals: knockout.filter((m) => m.bracket_round === "semi_final"),
      finals: knockout.filter((m) => m.bracket_round === "final"),
    };
  }, [matches]);

  const BracketNode = ({
    match,
    title,
    isCenter,
  }: {
    match?: Match;
    title: string;
    isCenter?: boolean;
  }) => {
    return (
      <div
        className={`w-48 bg-white border ${
          isCenter
            ? "border-amber-400 shadow-lg shadow-amber-400/20"
            : "border-amber-200 shadow-sm"
        } rounded-xl p-2.5 text-xs flex flex-col gap-1.5 relative z-10`}
      >
        <div
          className={`text-[10px] font-black uppercase text-center mb-0.5 tracking-wider ${
            isCenter ? "text-orange-600" : "text-slate-500"
          }`}
        >
          {title}
        </div>
        <div className="flex justify-between items-center bg-amber-50/70 rounded-lg px-2 py-1.5">
          <span className="truncate max-w-[110px] text-slate-900 font-bold">
            {match?.team_a?.name || "TBD"}
          </span>
          <span className="text-emerald-600 font-mono font-black tabular-nums">
            {match?.sets_team_a ?? "-"}
          </span>
        </div>
        <div className="flex justify-between items-center bg-amber-50/70 rounded-lg px-2 py-1.5">
          <span className="truncate max-w-[110px] text-slate-900 font-bold">
            {match?.team_b?.name || "TBD"}
          </span>
          <span className="text-emerald-600 font-mono font-black tabular-nums">
            {match?.sets_team_b ?? "-"}
          </span>
        </div>
      </div>
    );
  };

  const ChampionshipBracket = () => {
    return (
      <div className="space-y-6 pt-12 pb-8 overflow-x-auto custom-scrollbar">
        <h2 className="text-2xl font-black text-slate-900 tracking-wider px-2 flex items-center gap-3">
          <Trophy className="w-6 h-6 text-amber-500" /> CHAMPIONSHIP BRACKET
        </h2>
        <div className="min-w-[900px] p-6 rounded-3xl bg-amber-50/50 border border-amber-200/80 flex justify-center items-center gap-0">
          {/* Round 1 (QF Left) */}
          <div className="flex flex-col justify-around h-[400px] w-48 z-10">
            <BracketNode match={quarterFinals[0]} title="Quarter Final 1" />
            <BracketNode match={quarterFinals[1]} title="Quarter Final 2" />
          </div>

          <div className="flex flex-col justify-center h-[400px] w-8 relative">
            <div className="border-r-2 border-t-2 border-b-2 border-amber-300 h-[50%] w-full rounded-r-xl absolute top-1/4" />
            <div className="border-b-2 border-amber-300 w-full absolute top-1/2 right-0" />
          </div>

          {/* Round 2 (SF Left) */}
          <div className="flex flex-col justify-center h-[400px] w-48 z-10">
            <BracketNode match={semiFinals[0]} title="Semi Final 1" />
          </div>

          <div className="flex flex-col justify-center h-[400px] w-8 relative">
            <div className="border-b-2 border-amber-300 w-full" />
          </div>

          {/* Center (Final) */}
          <div className="flex flex-col justify-center h-[400px] w-56 mx-4 z-10">
            <BracketNode match={finals[0]} title="Championship Final" isCenter />
          </div>

          <div className="flex flex-col justify-center h-[400px] w-8 relative">
            <div className="border-b-2 border-amber-300 w-full" />
          </div>

          {/* Round 2 (SF Right) */}
          <div className="flex flex-col justify-center h-[400px] w-48 z-10">
            <BracketNode match={semiFinals[1]} title="Semi Final 2" />
          </div>

          <div className="flex flex-col justify-center h-[400px] w-8 relative">
            <div className="border-l-2 border-t-2 border-b-2 border-amber-300 h-[50%] w-full rounded-l-xl absolute top-1/4" />
            <div className="border-b-2 border-amber-300 w-full absolute top-1/2 left-0" />
          </div>

          {/* Round 1 (QF Right) */}
          <div className="flex flex-col justify-around h-[400px] w-48 z-10">
            <BracketNode match={quarterFinals[2]} title="Quarter Final 3" />
            <BracketNode match={quarterFinals[3]} title="Quarter Final 4" />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen pb-24 overflow-x-hidden font-sans selection:bg-amber-300 relative bg-[#FFFBF5] text-slate-900">
      <div className="fixed inset-0 grid-overlay -z-10 opacity-75 pointer-events-none" />

      <div className="fixed top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[55%] h-[50%] bg-amber-300/20 blur-[150px] rounded-full" />
        <div className="absolute top-[20%] right-[-10%] w-[45%] h-[55%] bg-orange-300/20 blur-[130px] rounded-full" />
        <div className="absolute bottom-[-10%] left-[20%] w-[60%] h-[40%] bg-red-200/15 blur-[150px] rounded-full" />
      </div>

      <Navbar />

      <main className="max-w-6xl mx-auto px-4 pt-12 space-y-16">
        {/* Header Section */}
        <div className="text-center space-y-4">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring" }}
            className="w-16 h-16 bg-amber-100 text-orange-600 border border-amber-200 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-sm"
          >
            <Calendar className="w-8 h-8" />
          </motion.div>
          <h1 className="text-4xl md:text-5xl font-black text-slate-900 uppercase tracking-tight italic">
            Tournament{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 pr-1">
              Fixtures
            </span>
          </h1>
          <p className="text-slate-600 max-w-2xl mx-auto text-lg">
            Follow the journey to the championship. Live match updates, knockout
            brackets, and match schedules.
          </p>
          <AlertsButton className="evl-gold-btn inline-flex items-center gap-2 min-h-12 px-6 rounded-xl" />
        </div>

        {loading ? (
          <div className="text-center py-20 text-orange-700 font-bold animate-pulse">
            LOADING FIXTURES...
          </div>
        ) : (
          <>
            {/* Live Match Hero Section */}
            {liveMatch && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="relative group"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-red-300/30 via-orange-200/30 to-amber-200/30 rounded-3xl blur-xl" />
                <div className="relative bg-white border-2 border-red-300 rounded-3xl p-8 shadow-xl shadow-red-500/10">
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-gradient-to-r from-red-700 to-orange-600 text-white font-black px-6 py-2 rounded-full text-sm tracking-widest flex items-center gap-2 shadow-lg shadow-red-500/30">
                    <span className="w-2 h-2 bg-white rounded-full animate-ping"></span>
                    LIVE NOW
                  </div>

                  <div className="flex flex-col md:flex-row items-center justify-between mt-4 gap-6 md:gap-0">
                    <div className="w-full md:w-[35%] flex flex-col items-center gap-2 md:gap-4">
                      <div
                        className="w-20 h-20 md:w-24 md:h-24 rounded-2xl md:rounded-3xl flex items-center justify-center overflow-hidden bg-amber-50 border-2 shadow-md"
                        style={{
                          borderColor: liveMatch.team_a?.color_theme || "#EA580C",
                        }}
                      >
                        {liveMatch.team_a?.logo_url ? (
                          <div className="relative w-full h-full">
                            <Image
                              src={liveMatch.team_a.logo_url}
                              alt="Team A Logo"
                              fill
                              className="object-cover"
                              sizes="(max-width: 768px) 80px, 96px"
                            />
                          </div>
                        ) : (
                          <span className="text-3xl md:text-4xl font-black text-slate-900">
                            {liveMatch.team_a?.name?.charAt(0)}
                          </span>
                        )}
                      </div>
                      <h2 className="text-xl md:text-2xl font-black text-slate-900 text-center tracking-tight">
                        {liveMatch.team_a?.name}
                      </h2>
                    </div>

                    <div className="w-full md:w-[30%] flex flex-col items-center">
                      <p className="text-[10px] md:text-xs font-black text-amber-800 mb-2 tracking-widest uppercase bg-amber-100 px-4 py-1.5 rounded-full border border-amber-200">
                        Set {liveMatch.current_set || 1}
                      </p>

                      {/* Points Display */}
                      <div className="text-6xl md:text-7xl font-black font-mono text-slate-900 flex justify-center items-center gap-3 md:gap-6 mb-3 tabular-nums">
                        <span className="text-emerald-600">
                          {liveMatch.points_team_a || 0}
                        </span>
                        <span className="text-slate-300 text-4xl">:</span>
                        <span className="text-emerald-600">
                          {liveMatch.points_team_b || 0}
                        </span>
                      </div>

                      {/* Sets Display */}
                      <div className="text-sm font-bold text-slate-500 flex justify-center gap-6 border-t border-slate-100 pt-3 w-full max-w-[180px]">
                        <span className="flex flex-col items-center">
                          <span className="text-xl font-black text-slate-900 tabular-nums">
                            {liveMatch.sets_team_a}
                          </span>
                          Sets
                        </span>
                        <span className="flex flex-col items-center">
                          <span className="text-xl font-black text-slate-900 tabular-nums">
                            {liveMatch.sets_team_b}
                          </span>
                          Sets
                        </span>
                      </div>
                      {Boolean(liveMatch.set_scores?.length) && (
                        <p className="mt-3 text-sm font-bold font-mono tabular-nums text-slate-600">
                          {formatSetScores(liveMatch.set_scores)}
                        </p>
                      )}
                      <Link
                        href={`/match/${liveMatch.id}`}
                        prefetch={false}
                        className="mt-4 min-h-11 px-5 flex items-center gap-1 rounded-xl bg-slate-900 hover:bg-slate-800 text-sm font-bold text-white transition-colors"
                      >
                        View match <ChevronRight className="w-4 h-4" />
                      </Link>
                    </div>

                    <div className="w-full md:w-[35%] flex flex-col items-center gap-2 md:gap-4">
                      <div
                        className="w-20 h-20 md:w-24 md:h-24 rounded-2xl md:rounded-3xl flex items-center justify-center overflow-hidden bg-amber-50 border-2 shadow-md"
                        style={{
                          borderColor: liveMatch.team_b?.color_theme || "#F59E0B",
                        }}
                      >
                        {liveMatch.team_b?.logo_url ? (
                          <div className="relative w-full h-full">
                            <Image
                              src={liveMatch.team_b.logo_url}
                              alt="Team B Logo"
                              fill
                              className="object-cover"
                              sizes="(max-width: 768px) 80px, 96px"
                            />
                          </div>
                        ) : (
                          <span className="text-3xl md:text-4xl font-black text-slate-900">
                            {liveMatch.team_b?.name?.charAt(0)}
                          </span>
                        )}
                      </div>
                      <h2 className="text-xl md:text-2xl font-black text-slate-900 text-center tracking-tight">
                        {liveMatch.team_b?.name}
                      </h2>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Championship Bracket */}
            <ChampionshipBracket />

            {/* Upcoming & Completed Grids */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 pt-8">
              {/* Upcoming Matches */}
              <div className="space-y-6">
                <h2 className="text-2xl font-black text-slate-900 tracking-wider px-2 flex items-center gap-3">
                  <PlayCircle className="w-6 h-6 text-orange-600" /> UPCOMING
                  MATCHES
                </h2>
                {upcomingMatches.length === 0 ? (
                  <div className="p-12 text-center border border-amber-200 border-dashed rounded-3xl text-slate-500 font-bold bg-white">
                    NO UPCOMING MATCHES
                  </div>
                ) : (
                  <div className="space-y-4">
                    {(showAllUpcoming
                      ? upcomingMatches
                      : upcomingMatches.slice(0, 3)
                    ).map((m) => (
                      <MatchCard key={m.id} m={m} />
                    ))}
                    {upcomingMatches.length > 3 && (
                      <div className="pt-4 flex justify-center">
                        <button
                          onClick={() => setShowAllUpcoming(!showAllUpcoming)}
                          className="px-6 py-2.5 bg-amber-50 hover:bg-amber-100 text-orange-700 text-xs font-black tracking-widest uppercase rounded-full border border-amber-300 transition-colors shadow-sm"
                        >
                          {showAllUpcoming
                            ? "Show Less"
                            : `See More (${upcomingMatches.length - 3})`}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Completed Matches */}
              <div className="space-y-6">
                <h2 className="text-2xl font-black text-slate-900 tracking-wider px-2 flex items-center gap-3">
                  <Calendar className="w-6 h-6 text-emerald-600" /> COMPLETED
                  MATCHES
                </h2>
                <DayResultsButton matches={matches} className="w-full px-4" />
                {completedMatches.length === 0 ? (
                  <div className="p-12 text-center border border-amber-200 border-dashed rounded-3xl text-slate-500 font-bold bg-white">
                    NO COMPLETED MATCHES
                  </div>
                ) : (
                  <div className="space-y-4">
                    {(showAllCompleted
                      ? completedMatches
                      : completedMatches.slice(0, 3)
                    ).map((m) => (
                      <MatchCard key={m.id} m={m} />
                    ))}
                    {completedMatches.length > 3 && (
                      <div className="pt-4 flex justify-center">
                        <button
                          onClick={() => setShowAllCompleted(!showAllCompleted)}
                          className="px-6 py-2.5 bg-amber-50 hover:bg-amber-100 text-orange-700 text-xs font-black tracking-widest uppercase rounded-full border border-amber-300 transition-colors shadow-sm"
                        >
                          {showAllCompleted
                            ? "Show Less"
                            : `See More (${completedMatches.length - 3})`}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
