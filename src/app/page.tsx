"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import Navbar from "@/components/navbar";
import {
  Trophy,
  Play,
  MapPin,
  Radio,
  ChevronRight,
  Sun,
} from "lucide-react";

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

export default function Home() {
  const [scheduleTab, setScheduleTab] = useState("scheduled");
  const [liveMatch, setLiveMatch] = useState<any>(null);
  const [matches, setMatches] = useState<any[]>([]);
  const [playerSession, setPlayerSession] = useState<any>(null);
  const [teams, setTeams] = useState<any[]>([]);
  const [standings, setStandings] = useState<any[]>([]);

  useEffect(() => {
    const fetchLiveMatch = async () => {
      try {
        const res = await fetch("/api/live");
        const data = await res.json();
        if (data.liveMatch) {
          setLiveMatch(data.liveMatch);
        } else {
          setLiveMatch(null);
        }
      } catch (e) {
        console.error("Failed to fetch live match", e);
      }
    };

    fetchLiveMatch();
    const interval = setInterval(fetchLiveMatch, 10000);

    const fetchMatches = async () => {
      try {
        const res = await fetch("/api/public/fixtures");
        if (!res.ok) throw new Error("Failed to fetch matches");
        let data = await res.json();

        if (Array.isArray(data)) {
          data = data.sort((a, b) => {
            const timeA = formatTime(a.match_time || "00:00");
            const timeB = formatTime(b.match_time || "00:00");
            const dateA = new Date(`${a.match_date} ${timeA}`);
            const dateB = new Date(`${b.match_date} ${timeB}`);
            if (!isNaN(dateA.getTime()) && !isNaN(dateB.getTime())) {
              return dateA.getTime() - dateB.getTime();
            }
            if (a.match_date !== b.match_date)
              return (a.match_date || "").localeCompare(b.match_date || "");
            return timeA.localeCompare(timeB);
          });
        }

        setMatches(data || []);
      } catch (err) {
        console.error("Failed to fetch matches", err);
      }
    };
    fetchMatches();

    const fetchHomeData = async () => {
      try {
        const res = await fetch("/api/public/home");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.teams)) setTeams(data.teams);
          if (Array.isArray(data.standings)) setStandings(data.standings);
        }
      } catch (e) {
        console.error("Failed to fetch home data", e);
      }
    };
    fetchHomeData();

    const checkSession = async () => {
      try {
        const res = await fetch("/api/players/me");
        if (res.ok) {
          const data = await res.json();
          setPlayerSession(data.player);
        }
      } catch (e) {
        // ignore
      }
    };
    checkSession();

    return () => clearInterval(interval);
  }, []);

  const filteredMatches = matches.filter((m) => m.status === scheduleTab);
  const filteredMatches1 = matches.filter((m) => m.status === "live");

  return (
    <div className="min-h-screen overflow-x-hidden font-sans selection:bg-amber-200 selection:text-slate-900 relative bg-[#FFFDF9] text-slate-900">
      {/* Sunlit Court Grid Overlay */}
      <div className="fixed inset-0 grid-overlay -z-10 opacity-80 pointer-events-none" />

      {/* Warm Daytime Ambient Glows */}
      <div className="fixed top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
        <div className="absolute top-[-10%] left-[-8%] w-[50%] h-[45%] bg-sky-200/40 blur-[140px] rounded-full" />
        <div className="absolute top-[15%] right-[-8%] w-[45%] h-[50%] bg-amber-200/40 blur-[130px] rounded-full" />
        <div className="absolute bottom-[-10%] left-[20%] w-[60%] h-[35%] bg-orange-100/50 blur-[140px] rounded-full" />
      </div>

      {/* Navbar */}
      <Navbar />

      <main className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* 1. HERO SECTION - Sunlit Spring / Summer Championship Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-amber-200/70 shadow-[0_20px_50px_-15px_rgba(2,132,199,0.28)] bg-gradient-to-br from-sky-400 via-cyan-300 to-amber-200 p-0">
          {/* Warm Sun Flare Radial Glow */}
          <div
            className="absolute inset-0 pointer-events-none z-0"
            style={{
              backgroundImage:
                "radial-gradient(circle at 82% 22%, rgba(254, 240, 138, 0.78) 0%, rgba(251, 191, 36, 0.25) 28%, transparent 60%), radial-gradient(circle at 12% 85%, rgba(255, 255, 255, 0.35) 0%, transparent 45%)",
            }}
          />

          {/* Subtle Court-Line Geometry */}
          <svg
            aria-hidden="true"
            className="absolute inset-0 w-full h-full opacity-20 pointer-events-none z-0"
            viewBox="0 0 1200 500"
            preserveAspectRatio="none"
          >
            <rect x="40" y="36" width="1120" height="428" rx="24" fill="none" stroke="white" strokeWidth="2" />
            <line x1="600" y1="36" x2="600" y2="464" stroke="white" strokeWidth="2" strokeDasharray="8 8" />
            <line x1="380" y1="36" x2="380" y2="464" stroke="white" strokeWidth="1.5" opacity="0.6" />
            <line x1="820" y1="36" x2="820" y2="464" stroke="white" strokeWidth="1.5" opacity="0.6" />
          </svg>

          <div className="relative z-20 p-6 sm:p-8 lg:px-10 lg:py-8 flex flex-col md:flex-row items-center justify-between gap-8">
            {/* Left Content Stack */}
            <div className="flex-[1.2] max-w-2xl flex flex-col items-center md:items-start text-center md:text-left space-y-5">
              {/* Frosted Sponsor & Championship Lockup Card */}
              <div className="w-full max-w-[540px] rounded-2xl bg-white/80 backdrop-blur-md border border-white/80 shadow-lg p-5 sm:p-6 space-y-4">
                {/* Wendy's Presents */}
                <div className="flex flex-col items-center md:items-start gap-1">
                  <div className="flex items-center gap-3">
                    <img
                      src="/wendys_logo.png"
                      alt="Wendy's"
                      className="h-11 sm:h-12 w-auto object-contain"
                    />
                    <span className="text-[11px] font-black tracking-[0.25em] text-slate-600 uppercase">
                      PRESENTS
                    </span>
                  </div>
                </div>

                {/* EVL 3.0 + Summer Edition Badge */}
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
                  <span className="text-4xl sm:text-5xl font-black tracking-tight text-slate-900 leading-none font-display">
                    EVL 3.0
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 text-slate-950 text-xs sm:text-sm font-black tracking-widest uppercase shadow-md shadow-amber-500/25">
                    <Sun className="w-4 h-4" /> SUMMER SMASH
                  </span>
                </div>

                {/* Co-Presented By / Hospitality Partner Divider Block */}
                <div className="pt-3 border-t border-slate-200/80 grid grid-cols-2 gap-4 items-center">
                  <div className="flex flex-col items-center md:items-start">
                    <span className="text-[9px] font-black tracking-[0.2em] text-slate-500 uppercase mb-1">
                      CO-PRESENTED BY
                    </span>
                    <img
                      src="/enser_logo.png"
                      alt="Enser"
                      className="h-8 sm:h-9 w-auto object-contain"
                    />
                  </div>
                  <div className="flex flex-col items-center md:items-start border-l border-slate-200/80 pl-4">
                    <span className="text-[9px] font-black tracking-[0.2em] text-slate-500 uppercase mb-1">
                      HOSPITALITY PARTNER
                    </span>
                    <img
                      src="/namhra_logo.png"
                      alt="Namhra Hospitality"
                      className="h-8 sm:h-9 w-auto object-contain"
                    />
                  </div>
                </div>
              </div>

              {/* Tagline */}
              <h1 className="text-3xl md:text-4xl lg:text-[40px] font-black leading-none tracking-tight italic uppercase flex flex-wrap gap-2.5 justify-center md:justify-start">
                <span className="px-3 py-1 rounded-xl bg-white/85 text-amber-600 shadow-sm">
                  RISE.
                </span>
                <span className="px-3 py-1 rounded-xl bg-white/85 text-sky-600 shadow-sm">
                  SPIKE.
                </span>
                <span className="px-3 py-1 rounded-xl bg-slate-900 text-white shadow-sm">
                  DOMINATE.
                </span>
              </h1>

              {/* Hero CTAs */}
              <div className="flex flex-wrap gap-4 justify-center md:justify-start pt-1">
                <Link
                  href="/fixtures"
                  className="px-8 py-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-base font-extrabold shadow-lg shadow-sky-600/25 transition-all duration-300 hover:-translate-y-0.5"
                >
                  VIEW MATCHES
                </Link>
                <button
                  onClick={() =>
                    window.open(
                      "https://www.youtube.com/@EterniaVolleyball",
                      "_blank"
                    )
                  }
                  className="px-8 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-base font-bold shadow-lg shadow-amber-500/25 transition-all duration-300 flex items-center gap-2 hover:-translate-y-0.5"
                >
                  <Play className="w-5 h-5 fill-current" /> WATCH LIVE
                </button>
              </div>
            </div>

            {/* Right Visual: EVL Crest with Sunlit Rim Lighting & Golden Energy Arcs */}
            <div className="flex-1 w-full max-w-[360px] md:max-w-none flex justify-center items-center">
              <div className="relative w-full aspect-square max-w-[340px] md:max-w-[420px] lg:max-w-[460px]">
                {/* Sunburst Halo & Golden Energy Arcs */}
                <div className="absolute inset-4 rounded-full bg-gradient-to-tr from-amber-300/60 via-white/50 to-sky-200/40 blur-2xl animate-pulse" />
                <div className="absolute inset-6 rounded-full border-2 border-dashed border-white/60 animate-[spin_28s_linear_infinite]" />
                <div className="absolute inset-12 rounded-full border-2 border-amber-300/70" />

                <div className="relative w-full h-full flex items-center justify-center group transition-all duration-500 hover:scale-[1.04] animate-float-slow">
                  <img
                    src="/evl-hero.png"
                    alt="Eternia Volleyball League"
                    className="w-[88%] h-[88%] object-contain filter drop-shadow-[0_20px_35px_rgba(15,23,42,0.28)]"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* LIVE MATCH TICKER BANNER */}
        {liveMatch && (
          <section className="rounded-2xl bg-gradient-to-r from-rose-500 via-orange-500 to-amber-500 p-[2px] shadow-lg shadow-orange-500/15">
            <div className="rounded-[14px] bg-white/95 backdrop-blur-md px-5 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500 text-white text-xs font-black tracking-widest uppercase">
                  <Radio className="w-3.5 h-3.5 animate-pulse" /> LIVE NOW
                </span>
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Set {liveMatch.current_set || 1} · {liveMatch.venue || "Eternia Arena"}
                </span>
              </div>

              <div className="flex items-center gap-4 font-display">
                <div className="flex items-center gap-2">
                  {liveMatch.team_a?.logo_url && (
                    <img
                      src={liveMatch.team_a.logo_url}
                      alt={liveMatch.team_a?.name}
                      className="w-8 h-8 rounded-lg object-cover border border-slate-200"
                    />
                  )}
                  <span className="font-black text-slate-900 text-base sm:text-lg uppercase">
                    {liveMatch.team_a?.name || "Team A"}
                  </span>
                </div>

                <div className="px-4 py-1 rounded-xl bg-amber-50 border border-amber-200 font-mono font-black text-xl text-slate-900 tabular-nums">
                  {liveMatch.points_team_a ?? 0} - {liveMatch.points_team_b ?? 0}
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-black text-slate-900 text-base sm:text-lg uppercase">
                    {liveMatch.team_b?.name || "Team B"}
                  </span>
                  {liveMatch.team_b?.logo_url && (
                    <img
                      src={liveMatch.team_b.logo_url}
                      alt={liveMatch.team_b?.name}
                      className="w-8 h-8 rounded-lg object-cover border border-slate-200"
                    />
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href="/fixtures"
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black uppercase tracking-wider transition-colors"
                >
                  Live Score
                </Link>
                <button
                  onClick={() =>
                    window.open("https://www.youtube.com/@EterniaVolleyball", "_blank")
                  }
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-current" /> Watch Stream
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 2. DASHBOARD GRID */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Left Column (Span 2) */}
          <div className="xl:col-span-2 space-y-6">
            {/* Top Teams */}
            <section className="card-base p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-black tracking-tight text-slate-900 uppercase italic">
                  TOP FRANCHISES
                </h2>
                <Link
                  href="/teams"
                  className="text-xs font-black text-sky-600 hover:text-sky-800 uppercase tracking-widest flex items-center gap-0.5"
                >
                  View All <ChevronRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                {teams.length === 0
                  ? Array.from({ length: 5 }).map((_, i) => (
                      <div
                        key={i}
                        className="p-5 flex flex-col items-center text-center bg-sky-50/50 border border-sky-100 rounded-2xl animate-pulse"
                      >
                        <div className="w-14 h-14 md:w-16 md:h-16 bg-sky-100 rounded-2xl mb-4" />
                        <div className="h-3 w-16 bg-slate-200 rounded mb-3" />
                        <div className="w-full border-t border-slate-100 pt-3 flex justify-between">
                          <div className="h-3 w-10 bg-slate-200 rounded" />
                          <div className="h-3 w-10 bg-slate-100 rounded" />
                        </div>
                      </div>
                    ))
                  : teams.slice(0, 5).map((team) => {
                      const teamColor = team.color_theme || "#0284c7";
                      return (
                        <Link
                          key={team.id}
                          href="/teams"
                          className="group p-5 flex flex-col items-center text-center cursor-pointer bg-white border border-slate-200/80 hover:border-sky-300 rounded-2xl relative overflow-hidden shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300"
                        >
                          {/* Vibrant team color top strip */}
                          <div
                            className="absolute top-0 left-0 w-full h-1.5"
                            style={{ backgroundColor: teamColor }}
                          />
                          <div
                            className="w-14 h-14 md:w-16 md:h-16 rounded-2xl mt-1 mb-4 flex items-center justify-center border-2 overflow-hidden shadow-sm group-hover:scale-105 transition-all duration-300"
                            style={{
                              backgroundColor: `${teamColor}15`,
                              borderColor: `${teamColor}60`,
                            }}
                          >
                            {team.logo_url ? (
                              <img
                                src={team.logo_url}
                                alt={team.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span
                                className="text-xl md:text-2xl font-black"
                                style={{ color: teamColor }}
                              >
                                {team.name?.charAt(0)}
                              </span>
                            )}
                          </div>
                          <span className="font-extrabold text-slate-900 text-xs md:text-sm tracking-wide mb-3 uppercase group-hover:text-sky-600 transition-colors">
                            {team.name}
                          </span>
                          <div className="w-full flex justify-between text-[10px] text-slate-500 uppercase font-bold border-t border-slate-100 pt-3">
                            <div className="flex flex-col items-start">
                              <span className="text-slate-400 font-semibold">
                                Owner
                              </span>
                              <span className="text-slate-700 font-extrabold mt-0.5">
                                {team.owner_name?.split(" ")[0] || "—"}
                              </span>
                            </div>
                          </div>
                        </Link>
                      );
                    })}
              </div>
            </section>

            {/* Live Matches */}
            <section className="card-base p-6 bg-sky-50/40">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-black tracking-tight text-slate-900 uppercase italic flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                  LIVE MATCHES
                </h2>
                <Link href="/fixtures">
                  <button className="text-xs font-black text-sky-600 hover:text-sky-800 uppercase tracking-widest flex items-center gap-0.5">
                    View All <ChevronRight className="w-4 h-4" />
                  </button>
                </Link>
              </div>
              {filteredMatches1.length === 0 ? (
                <div className="text-center py-8 rounded-2xl bg-white/80 border border-sky-100 text-slate-500 font-bold text-xs tracking-widest uppercase">
                  No Live Matches Right Now
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {filteredMatches1.slice(0, 3).map((match) => (
                    <div
                      key={match.id}
                      className="p-5 cursor-pointer group bg-white border border-rose-200 hover:border-rose-300 rounded-2xl relative overflow-hidden shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300"
                    >
                      <div className="h-1 w-full bg-gradient-to-r from-rose-500 to-amber-400 absolute top-0 left-0" />

                      <div className="flex justify-between items-center mb-5 pt-1">
                        <div className="text-center w-1/3 flex flex-col items-center">
                          <div className="w-10 h-10 bg-sky-50 rounded-xl border border-sky-200 flex items-center justify-center text-slate-900 text-xs font-black mb-2 shadow-sm group-hover:scale-105 transition-all duration-300 overflow-hidden">
                            {match.team_a?.logo_url ? (
                              <img
                                src={match.team_a.logo_url}
                                alt="Logo"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span>{match.team_a?.name?.[0] || "T"}</span>
                            )}
                          </div>
                          <span className="text-[10px] font-black text-slate-800 uppercase tracking-wider truncate max-w-[80px]">
                            {match.team_a?.name || "TBD"}
                          </span>
                        </div>

                        <div className="text-center w-1/3">
                          <div className="inline-block px-2.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-[9px] text-rose-600 font-extrabold uppercase mb-2 tracking-widest">
                            {formatDate(match.match_date)}
                          </div>
                          <div className="text-xs md:text-sm font-black text-slate-900 font-mono tracking-tight">
                            {formatTime(match.match_time)}
                          </div>
                        </div>

                        <div className="text-center w-1/3 flex flex-col items-center">
                          <div className="w-10 h-10 bg-sky-50 rounded-xl border border-sky-200 flex items-center justify-center text-slate-900 text-xs font-black mb-2 shadow-sm group-hover:scale-105 transition-all duration-300 overflow-hidden">
                            {match.team_b?.logo_url ? (
                              <img
                                src={match.team_b.logo_url}
                                alt="Logo"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span>{match.team_b?.name?.[0] || "T"}</span>
                            )}
                          </div>
                          <span className="text-[10px] font-black text-slate-800 uppercase tracking-wider truncate max-w-[80px]">
                            {match.team_b?.name || "TBD"}
                          </span>
                        </div>
                      </div>

                      <div className="text-center text-[10px] text-slate-600 font-bold flex items-center justify-center gap-1.5 border-t border-slate-100 pt-3">
                        <MapPin className="w-3.5 h-3.5 text-sky-600" />{" "}
                        <span className="truncate">
                          {match.venue || "Eternia Arena"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Column (Span 1) */}
          <div className="xl:col-span-1">
            {/* Points Table */}
            <section className="card-base p-6 h-full flex flex-col">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-black tracking-tight text-slate-900 uppercase italic">
                  LEADERBOARD
                </h2>
                <Link href="/points-table">
                  <button className="px-3.5 py-1.5 bg-sky-50 border border-sky-200 text-sky-700 text-[10px] font-extrabold rounded-lg hover:bg-sky-600 hover:text-white transition-colors uppercase tracking-wider">
                    FULL TABLE
                  </button>
                </Link>
              </div>

              <div className="overflow-x-auto flex-grow">
                <table className="w-full text-sm text-left">
                  <thead className="text-[10px] text-slate-600 uppercase font-black tracking-wider border-b border-sky-100 bg-sky-50/70">
                    <tr>
                      <th className="py-2.5 px-2 rounded-tl-lg">Pos</th>
                      <th className="py-2.5 px-2">Team</th>
                      <th className="py-2.5 px-2 text-center">P</th>
                      <th className="py-2.5 px-2 text-center">W</th>
                      <th className="py-2.5 px-2 text-center">L</th>
                      <th className="py-2.5 px-2 text-center">Pts</th>
                      <th className="py-2.5 px-2 text-right rounded-tr-lg">Form</th>
                    </tr>
                  </thead>
                  <tbody>
                    {standings.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-8 text-center text-slate-500 text-xs font-bold tracking-widest"
                        >
                          NO STANDINGS DATA
                        </td>
                      </tr>
                    ) : (
                      standings.slice(0, 5).map((row: any, index: number) => {
                        const team = row.team || {};
                        return (
                          <tr
                            key={row.team_id || index}
                            className="border-b border-slate-100 hover:bg-amber-50/40 transition-colors group"
                          >
                            <td className="py-3.5 px-2">
                              {index === 0 ? (
                                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-amber-100 border border-amber-300 text-amber-700 text-xs font-black">
                                  1
                                </span>
                              ) : index === 1 ? (
                                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 border border-slate-300 text-slate-700 text-xs font-black">
                                  2
                                </span>
                              ) : index === 2 ? (
                                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-orange-100 border border-orange-300 text-orange-700 text-xs font-black">
                                  3
                                </span>
                              ) : (
                                <span className="text-slate-600 font-bold ml-2">
                                  {index + 1}
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-2 font-bold">
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 bg-sky-50 rounded-lg overflow-hidden flex items-center justify-center text-[10px] border border-sky-200 hidden sm:flex text-slate-700 font-black shrink-0">
                                  {team.logo_url ? (
                                    <img
                                      src={team.logo_url}
                                      alt=""
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    (team.name || "?")[0]
                                  )}
                                </div>
                                <span className="truncate max-w-[80px] sm:max-w-none text-slate-800 group-hover:text-sky-700 transition-colors">
                                  {team.name || "Unknown"}
                                </span>
                              </div>
                            </td>
                            <td className="py-3.5 px-2 text-center font-bold text-slate-600 font-mono tabular-nums">
                              {row.played || 0}
                            </td>
                            <td className="py-3.5 px-2 text-center font-bold text-emerald-600 font-mono tabular-nums">
                              {row.wins || 0}
                            </td>
                            <td className="py-3.5 px-2 text-center font-bold text-slate-500 font-mono tabular-nums">
                              {row.losses || 0}
                            </td>
                            <td className="py-3.5 px-2 text-center font-black text-sky-600 font-mono text-base tabular-nums">
                              {row.points || 0}
                            </td>
                            <td className="py-3.5 px-2 text-right">
                              <span className="text-[10px] text-slate-400 font-medium italic">
                                -
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>

        {/* 4. SCHEDULE & BOTTOM CTA */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 pb-12">
          <section className="xl:col-span-2 card-base p-6 bg-orange-50/30">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-black tracking-tight text-slate-900 uppercase italic">
                UPCOMING SCHEDULE
              </h2>
              <Link href="/fixtures">
                <button className="text-xs font-black text-sky-600 hover:text-sky-800 uppercase tracking-widest hidden sm:block">
                  View Full
                </button>
              </Link>
            </div>

            <div className="flex gap-2 border-b border-sky-100 mb-6 pb-3">
              {["SCHEDULED", "LIVE", "COMPLETED"].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setScheduleTab(tab.toLowerCase())}
                  className={`px-4 py-1.5 text-xs font-black rounded-full transition-all duration-300 tracking-wider ${
                    scheduleTab === tab.toLowerCase()
                      ? "bg-sky-600 text-white shadow-md shadow-sky-600/20"
                      : "text-slate-600 hover:text-slate-900 hover:bg-sky-50"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {filteredMatches.length === 0 && (
                <div className="text-center py-12 text-slate-500 font-extrabold text-sm tracking-widest">
                  COMING SOON
                </div>
              )}
              {filteredMatches.slice(0, 3).map((match) => (
                <div
                  key={match.id}
                  className="group flex flex-col sm:flex-row items-center justify-between p-4 bg-white border border-slate-200/80 hover:border-sky-300 rounded-2xl shadow-sm hover:shadow-md transition-all gap-4"
                >
                  <div className="w-full sm:w-1/4 text-center sm:text-left border-b sm:border-b-0 border-slate-100 pb-2 sm:pb-0">
                    <div className="inline-block px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] text-amber-800 font-black mb-1">
                      {formatDate(match.match_date)}
                    </div>
                    <div className="text-sm font-black text-slate-900 font-mono">
                      {formatTime(match.match_time)}
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-4 w-full sm:w-1/2">
                    <span className="font-extrabold text-xs md:text-sm hidden sm:block w-32 text-right text-slate-800 group-hover:text-sky-700 truncate">
                      {match.team_a?.name || "TBD"}
                    </span>
                    <div className="w-10 h-10 bg-sky-50 rounded-xl border border-sky-200 flex items-center justify-center text-slate-900 text-xs font-bold overflow-hidden shadow-sm group-hover:scale-105 transition-transform shrink-0">
                      {match.team_a?.logo_url ? (
                        <img
                          src={match.team_a.logo_url}
                          alt="Logo"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        match.team_a?.name?.[0] || "T"
                      )}
                    </div>
                    <span className="text-[10px] text-sky-700 font-black tracking-widest px-2.5 py-1 rounded bg-sky-50 border border-sky-200 shrink-0">
                      VS
                    </span>
                    <div className="w-10 h-10 bg-sky-50 rounded-xl border border-sky-200 flex items-center justify-center text-slate-900 text-xs font-bold overflow-hidden shadow-sm group-hover:scale-105 transition-transform shrink-0">
                      {match.team_b?.logo_url ? (
                        <img
                          src={match.team_b.logo_url}
                          alt="Logo"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        match.team_b?.name?.[0] || "T"
                      )}
                    </div>
                    <span className="font-extrabold text-xs md:text-sm hidden sm:block w-32 text-left text-slate-800 group-hover:text-sky-700 truncate">
                      {match.team_b?.name || "TBD"}
                    </span>
                  </div>
                  {/* Dummy right column to balance the date on the left and force absolute center */}
                  <div className="hidden sm:block sm:w-1/4"></div>
                </div>
              ))}
              {filteredMatches.length > 3 && (
                <div className="pt-4 flex justify-center">
                  <Link href="/fixtures">
                    <button className="px-6 py-2.5 bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-black tracking-widest uppercase rounded-xl border border-sky-200 transition-colors shadow-sm">
                      See More Matches
                    </button>
                  </Link>
                </div>
              )}
            </div>
          </section>

          <section className="xl:col-span-1 relative rounded-3xl overflow-hidden shadow-xl border border-sky-200 group bg-gradient-to-br from-sky-600 via-sky-500 to-cyan-500">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(251,191,36,0.35),transparent_55%)] z-10 pointer-events-none" />
            <div className="relative z-20 p-8 flex flex-col items-center justify-center h-full text-center min-h-[300px]">
              <div className="w-16 h-16 bg-amber-400 rounded-2xl flex items-center justify-center mb-6 shadow-lg shadow-amber-500/30 transform -rotate-6 group-hover:rotate-0 transition-transform duration-500">
                <Trophy className="w-8 h-8 text-slate-950" />
              </div>
              <h3 className="text-3xl font-black text-white italic mb-2 tracking-tight">
                REGISTRATIONS CLOSED
              </h3>
              <p className="text-sky-100 text-xs font-black tracking-widest mb-8 uppercase">
                CHECK PLAYER LIST OF EVL SEASON 3
              </p>
              <Link
                href="/fixtures"
                className="w-full py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black uppercase tracking-widest rounded-xl shadow-lg shadow-amber-500/25 transition-all hover:scale-[1.02] active:scale-95 text-sm"
              >
                VIEW MATCHES
              </Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
