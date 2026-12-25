"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Navbar from "@/components/navbar";
import {
  Trophy,
  Play,
  MapPin,
  Radio,
  ChevronRight,
  Flame,
  Gavel,
} from "lucide-react";
import { fetchCached, getCachedData, prefetchRouteData } from "@/lib/client-cache";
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
    const hours = parseInt(match[1]);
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

const sortMatchesChronologically = (data: any[]) => {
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

type HomeApiResponse = {
  teams?: any[];
  standings?: any[];
  matches?: any[];
};

export default function Home() {
  const initialHome = getCachedData<HomeApiResponse>("/api/public/home");
  const initialSettings = getCachedData<{
    current_season_label?: string;
    registration_open?: boolean;
  }>("/api/public/settings");
  const initialMatches = sortMatchesChronologically(initialHome?.matches ?? []);

  const [scheduleTab, setScheduleTab] = useState("scheduled");
  const [liveMatch, setLiveMatch] = useState<any>(
    () => initialMatches.find((m) => m.status === "live") ?? null
  );
  const [matches, setMatches] = useState<any[]>(() => initialMatches);
  const [teams, setTeams] = useState<any[]>(() => initialHome?.teams ?? []);
  const [standings, setStandings] = useState<any[]>(
    () => initialHome?.standings ?? []
  );
  const [seasonLabel, setSeasonLabel] = useState(
    () => initialSettings?.current_season_label || "EVL 4.0"
  );
  const [registrationOpen, setRegistrationOpen] = useState(() =>
    typeof initialSettings?.registration_open === "boolean"
      ? initialSettings.registration_open
      : true
  );

  // /api/live is fresher than the live match inside /api/public/home, so it wins once loaded.
  const hasFetchedLiveRef = useRef(false);
  const activeRef = useRef(true);

  const fetchLiveMatch = useCallback(async () => {
    try {
      const res = await fetch("/api/live");
      if (!res.ok) return;
      const live = await res.json();
      if (!activeRef.current) return;
      hasFetchedLiveRef.current = true;
      setLiveMatch(live);
    } catch (e) {
      console.error("Failed to fetch live match", e);
    }
  }, []);

  const loadHome = useCallback(() => {
    fetchCached<HomeApiResponse>("/api/public/home", { staleTimeMs: 20_000 })
      .then((data) => {
        if (!activeRef.current || !data) return;
        if (Array.isArray(data.teams)) setTeams(data.teams);
        if (Array.isArray(data.standings)) setStandings(data.standings);
        if (Array.isArray(data.matches)) {
          const sorted = sortMatchesChronologically(data.matches);
          setMatches(sorted);
          if (!hasFetchedLiveRef.current) {
            setLiveMatch(sorted.find((m) => m.status === "live") ?? null);
          }
        }
      })
      .catch((e) => {
        console.error("Failed to fetch home data", e);
      });
  }, []);

  const pollDelay = getScorePollDelay(matches, Boolean(liveMatch));
  usePolling(() => {
    fetchLiveMatch();
    // Outside a live match, also pick up finished or newly added fixtures.
    if (!liveMatch) loadHome();
  }, pollDelay);

  useEffect(() => {
    let active = true;
    activeRef.current = true;
    loadHome();

    fetchCached<{
      current_season_label?: string;
      registration_open?: boolean;
    }>("/api/public/settings", { staleTimeMs: 120_000 })
      .then((d) => {
        if (!active || !d) return;
        if (d.current_season_label) setSeasonLabel(d.current_season_label);
        if (typeof d.registration_open === "boolean") {
          setRegistrationOpen(d.registration_open);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
      activeRef.current = false;
    };
  }, [loadHome]);

  const filteredMatches = matches.filter((m) => m.status === scheduleTab);
  const filteredMatches1 = matches.filter((m) => m.status === "live");

  return (
    <div className="min-h-screen overflow-x-hidden font-sans selection:bg-amber-300 selection:text-slate-950 relative bg-[#FFFBF5] text-slate-900">
      {/* Subtle Kinetic Court Lines */}
      <div className="fixed inset-0 grid-overlay -z-10 opacity-70 pointer-events-none" />

      {/* Warm Diagonal Gold & Flame Ambient Shards */}
      <div className="fixed inset-0 overflow-hidden -z-10 pointer-events-none">
        <div className="absolute -top-24 -left-24 w-[480px] h-[480px] bg-amber-300/20 blur-[130px] rounded-full" />
        <div className="absolute top-[10%] right-[-6%] w-[460px] h-[460px] bg-orange-400/18 blur-[140px] rounded-full" />
        <div className="absolute bottom-[-12%] left-[25%] w-[520px] h-[360px] bg-red-500/10 blur-[140px] rounded-full" />
      </div>

      {/* Navbar */}
      <Navbar />

      <main className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* 1. HERO BANNER — Blazing Gold & Crimson Pro Arena */}
        <section className="relative overflow-hidden rounded-3xl border border-amber-200/90 shadow-[0_24px_55px_-16px_rgba(234,88,12,0.22)] bg-[#FFFBF5]">
          {/* Diagonal blazing stripe accents */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage:
                "linear-gradient(125deg, rgba(251,191,36,0.18) 0%, transparent 32%, rgba(249,115,22,0.08) 68%, rgba(220,38,38,0.12) 100%)",
            }}
          />

          {/* Hero Spike Art on Right (Desktop) + Subtle Blend */}
          <div className="hidden lg:block absolute inset-y-0 right-0 w-[62%] pointer-events-none z-0">
            <img
              src="/evl-spike-hero.jpg"
              alt="Eternia Volleyball League Athlete Spike"
              className="w-full h-full object-cover object-right"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(90deg, #FFFBF5 0%, rgba(255,251,245,0.88) 18%, rgba(255,251,245,0.2) 48%, transparent 100%)",
              }}
            />
          </div>

          <div className="relative z-10 p-6 sm:p-8 lg:px-10 lg:py-9 flex flex-col lg:flex-row items-center justify-between gap-8">
            {/* Left Content Stack */}
            <div className="w-full lg:max-w-[56%] flex flex-col items-center lg:items-start text-center lg:text-left space-y-5">
              {/* Hero Crest & Title Badge */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3">
                <img
                  src="/evl-logo.png"
                  alt="Eternia Volleyball League Logo"
                  className="w-16 h-16 sm:w-20 sm:h-20 object-contain drop-shadow-[0_10px_18px_rgba(234,88,12,0.28)]"
                />
                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-black tracking-widest uppercase shadow-sm">
                    <Flame className="w-3.5 h-3.5 fill-current" /> {seasonLabel} · ARENA EDITION
                  </span>
                  <span className="px-3 py-1 rounded-full bg-white border border-amber-200 text-slate-800 text-xs font-extrabold tracking-widest uppercase shadow-xs">
                    Eternia Premier League
                  </span>
                </div>
              </div>

              {/* Bold Headline */}
              <div className="space-y-2">
                <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black italic uppercase leading-[0.9] tracking-tight text-slate-900">
                  RISE.
                  <br />
                  <span className="text-slate-900">SPIKE.</span>
                  <br />
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 pr-2">
                    DOMINATE.
                  </span>
                </h1>
                <p className="text-sm sm:text-base font-bold text-slate-600 uppercase tracking-[0.14em] pt-1">
                  Eternia&apos;s Premier Volleyball League &amp; Live Player Auction
                </p>
              </div>

              {/* CTAs */}
              <div className="flex flex-wrap gap-3 justify-center lg:justify-start pt-1">
                {registrationOpen ? (
                  <Link
                    href="/register"
                    className="px-7 py-3.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 text-sm sm:text-base font-black uppercase tracking-wider shadow-lg shadow-amber-500/25 transition-all hover:-translate-y-0.5 inline-flex items-center gap-2"
                  >
                    REGISTER AS PLAYER <ChevronRight className="w-4 h-4" />
                  </Link>
                ) : (
                  <Link
                    href="/fixtures"
                    className="px-7 py-3.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 text-sm sm:text-base font-black uppercase tracking-wider shadow-lg shadow-amber-500/25 transition-all hover:-translate-y-0.5 inline-flex items-center gap-2"
                  >
                    VIEW MATCHES <ChevronRight className="w-4 h-4" />
                  </Link>
                )}
                <Link
                  href="/auction/summary"
                  onMouseEnter={() => prefetchRouteData("/auction/summary")}
                  className="px-7 py-3.5 rounded-xl bg-white hover:bg-amber-50 border border-slate-300 hover:border-orange-400 text-slate-900 text-sm sm:text-base font-extrabold uppercase tracking-wider shadow-sm transition-all flex items-center gap-2 hover:-translate-y-0.5"
                >
                  <Gavel className="w-4 h-4 text-orange-600" /> AUCTION SUMMARY
                </Link>
                <button
                  onClick={() =>
                    window.open("https://www.youtube.com/@EterniaVolleyball", "_blank")
                  }
                  className="px-7 py-3.5 rounded-xl bg-white hover:bg-amber-50 border border-slate-300 hover:border-orange-400 text-slate-900 text-sm sm:text-base font-extrabold uppercase tracking-wider shadow-sm transition-all flex items-center gap-2 hover:-translate-y-0.5"
                >
                  <Play className="w-4 h-4 fill-red-600 text-red-600" /> WATCH LIVE
                </button>
              </div>

              {/* Clean Frosted Sponsor Bar */}
              <div className="w-full max-w-[540px] rounded-2xl bg-white/90 backdrop-blur-md border border-amber-200/80 shadow-sm p-4 grid grid-cols-3 gap-3 items-center">
                <div className="flex flex-col items-center">
                  <span className="text-[9px] font-black tracking-[0.18em] text-slate-500 uppercase mb-1">
                    TITLE SPONSOR
                  </span>
                  <img
                    src="/wendys_logo.png"
                    alt="Wendy's"
                    className="h-8 sm:h-9 w-auto object-contain"
                  />
                </div>
                <div className="flex flex-col items-center border-l border-amber-100 pl-3">
                  <span className="text-[9px] font-black tracking-[0.18em] text-slate-500 uppercase mb-1">
                    CO-PRESENTED BY
                  </span>
                  <img
                    src="/enser_logo.png"
                    alt="Enser"
                    className="h-7 sm:h-8 w-auto object-contain"
                  />
                </div>
                <div className="flex flex-col items-center border-l border-amber-100 pl-3">
                  <span className="text-[9px] font-black tracking-[0.18em] text-slate-500 uppercase mb-1">
                    HOSPITALITY
                  </span>
                  <img
                    src="/namhra_logo.png"
                    alt="Namhra Hospitality"
                    className="h-7 sm:h-8 w-auto object-contain"
                  />
                </div>
              </div>
            </div>

            {/* Mobile/Tablet Hero Crest + Art Preview */}
            <div className="lg:hidden w-full max-w-md rounded-2xl overflow-hidden border border-amber-200 shadow-md bg-white">
              <img
                src="/evl-spike-hero.jpg"
                alt="Eternia Volleyball League"
                className="w-full h-52 object-cover object-right"
              />
            </div>
          </div>
        </section>

        {/* LIVE MATCH TICKER BANNER (Crimson Header Strip) */}
        {liveMatch && (
          <section className="rounded-2xl border border-red-200 bg-white shadow-[0_14px_34px_-12px_rgba(220,38,38,0.2)] overflow-hidden">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4 pr-4">
              <div className="w-full md:w-auto px-5 py-3.5 bg-gradient-to-r from-red-700 via-red-600 to-orange-600 text-white flex items-center justify-center md:justify-start gap-2.5 shrink-0">
                <Radio className="w-4 h-4 animate-pulse" />
                <span className="text-xs sm:text-sm font-black tracking-widest uppercase">
                  LIVE NOW
                </span>
                <span className="text-[11px] font-bold bg-white/20 px-2 py-0.5 rounded uppercase">
                  Set {liveMatch.current_set || 1}
                </span>
              </div>

              <div className="flex items-center gap-4 font-display py-2 md:py-0">
                <div className="flex items-center gap-2">
                  {liveMatch.team_a?.logo_url && (
                    <img
                      src={liveMatch.team_a.logo_url}
                      alt={liveMatch.team_a?.name}
                      className="w-8 h-8 rounded-lg object-cover border border-amber-200"
                    />
                  )}
                  <span className="font-black text-slate-900 text-base sm:text-lg uppercase">
                    {liveMatch.team_a?.name || "Team A"}
                  </span>
                </div>

                <div className="px-4 py-1 rounded-xl bg-amber-50 border border-amber-300 font-mono font-black text-xl text-slate-900 tabular-nums">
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
                      className="w-8 h-8 rounded-lg object-cover border border-amber-200"
                    />
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 pb-3 md:pb-0">
                <Link
                  href="/fixtures"
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black uppercase tracking-wider transition-colors"
                >
                  Live Score
                </Link>
                <button
                  onClick={() =>
                    window.open("https://www.youtube.com/@EterniaVolleyball", "_blank")
                  }
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-slate-950 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all"
                >
                  <Play className="w-3.5 h-3.5 fill-current" /> Watch Live
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 2. DASHBOARD GRID */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Left Column (Span 2) */}
          <div className="xl:col-span-2 space-y-6">
            {/* OUR TEAMS */}
            <section className="card-base p-6">
              <div className="flex justify-between items-center mb-5 pb-3 border-b border-amber-100">
                <h2 className="text-xl font-black tracking-tight text-slate-900 uppercase italic flex items-center gap-2">
                  <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-amber-400 to-orange-600" />
                  OUR TEAMS
                </h2>
                <Link
                  href="/teams"
                  onMouseEnter={() => prefetchRouteData("/teams")}
                  className="text-xs font-black text-orange-600 hover:text-orange-800 uppercase tracking-widest flex items-center gap-0.5"
                >
                  View All Teams <ChevronRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                {teams.length === 0
                  ? Array.from({ length: 5 }).map((_, i) => (
                      <div
                        key={i}
                        className="p-5 flex flex-col items-center text-center bg-amber-50/50 border border-amber-100 rounded-2xl animate-pulse"
                      >
                        <div className="w-14 h-14 md:w-16 md:h-16 bg-amber-100 rounded-2xl mb-4" />
                        <div className="h-3 w-16 bg-slate-200 rounded mb-3" />
                        <div className="w-full border-t border-slate-100 pt-3 flex justify-between">
                          <div className="h-3 w-10 bg-slate-200 rounded" />
                          <div className="h-3 w-10 bg-slate-100 rounded" />
                        </div>
                      </div>
                    ))
                  : teams.slice(0, 5).map((team) => {
                      const teamColor = team.color_theme || "#EA580C";
                      return (
                        <Link
                          key={team.id}
                          href="/teams"
                          className="group p-5 flex flex-col items-center text-center cursor-pointer bg-white border border-amber-200/70 hover:border-orange-400 rounded-2xl relative overflow-hidden shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300"
                        >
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
                          <span className="font-extrabold text-slate-900 text-xs md:text-sm tracking-wide mb-3 uppercase group-hover:text-orange-600 transition-colors">
                            {team.name}
                          </span>
                          <div className="w-full flex justify-between text-[10px] text-slate-500 uppercase font-bold border-t border-slate-100 pt-3">
                            <div className="flex flex-col items-start">
                              <span className="text-slate-400 font-semibold">
                                Owner
                              </span>
                              <span className="text-slate-800 font-extrabold mt-0.5">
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
            <section className="card-base p-6 bg-gradient-to-br from-white to-amber-50/40">
              <div className="flex justify-between items-center mb-5 pb-3 border-b border-amber-100">
                <h2 className="text-xl font-black tracking-tight text-slate-900 uppercase italic flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse" />
                  LIVE MATCHES
                </h2>
                <Link href="/fixtures">
                  <button className="text-xs font-black text-orange-600 hover:text-orange-800 uppercase tracking-widest flex items-center gap-0.5">
                    View All <ChevronRight className="w-4 h-4" />
                  </button>
                </Link>
              </div>
              {filteredMatches1.length === 0 ? (
                <div className="text-center py-8 rounded-2xl bg-amber-50/40 border border-amber-200/70 text-slate-600 font-bold text-xs tracking-widest uppercase">
                  No Live Matches Right Now
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {filteredMatches1.slice(0, 3).map((match) => (
                    <div
                      key={match.id}
                      className="p-5 cursor-pointer group bg-white border border-red-200 hover:border-orange-400 rounded-2xl relative overflow-hidden shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300"
                    >
                      <div className="h-1.5 w-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 absolute top-0 left-0" />

                      <div className="flex justify-between items-center mb-5 pt-1">
                        <div className="text-center w-1/3 flex flex-col items-center">
                          <div className="w-10 h-10 bg-amber-50 rounded-xl border border-amber-200 flex items-center justify-center text-slate-900 text-xs font-black mb-2 shadow-sm group-hover:scale-105 transition-all duration-300 overflow-hidden">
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
                          <div className="inline-block px-2.5 py-0.5 rounded bg-red-50 border border-red-200 text-[9px] text-red-700 font-extrabold uppercase mb-2 tracking-widest">
                            {formatDate(match.match_date)}
                          </div>
                          <div className="text-xs md:text-sm font-black text-slate-900 font-mono tracking-tight">
                            {formatTime(match.match_time)}
                          </div>
                        </div>

                        <div className="text-center w-1/3 flex flex-col items-center">
                          <div className="w-10 h-10 bg-amber-50 rounded-xl border border-amber-200 flex items-center justify-center text-slate-900 text-xs font-black mb-2 shadow-sm group-hover:scale-105 transition-all duration-300 overflow-hidden">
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
                        <MapPin className="w-3.5 h-3.5 text-orange-600" />{" "}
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

          {/* Right Column (Span 1): POINTS TABLE */}
          <div className="xl:col-span-1">
            <section className="card-base p-6 h-full flex flex-col">
              <div className="flex justify-between items-center mb-5 pb-3 border-b border-amber-100">
                <h2 className="text-xl font-black tracking-tight text-slate-900 uppercase italic flex items-center gap-2">
                  <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-amber-400 to-red-600" />
                  POINTS TABLE
                </h2>
                <Link
                  href="/points-table"
                  onMouseEnter={() => prefetchRouteData("/points-table")}
                >
                  <button className="px-3.5 py-1.5 bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-[10px] font-black rounded-lg hover:brightness-105 transition-all uppercase tracking-wider shadow-sm">
                    FULL TABLE
                  </button>
                </Link>
              </div>

              <div className="overflow-x-auto flex-grow">
                <table className="w-full text-sm text-left">
                  <thead className="text-[10px] text-slate-700 uppercase font-black tracking-wider border-b border-amber-200 bg-amber-50/80">
                    <tr>
                      <th className="py-2.5 px-2 rounded-tl-lg">Pos</th>
                      <th className="py-2.5 px-2">Team</th>
                      <th className="py-2.5 px-2 text-center">P</th>
                      <th className="py-2.5 px-2 text-center">W</th>
                      <th className="py-2.5 px-2 text-center">L</th>
                      <th className="py-2.5 px-2 text-center rounded-tr-lg">Pts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {standings.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-8 text-center text-slate-500 text-xs font-bold tracking-widest"
                        >
                          NO STANDINGS DATA
                        </td>
                      </tr>
                    ) : (
                      standings.slice(0, 6).map((row: any, index: number) => {
                        const team = row.team || {};
                        return (
                          <tr
                            key={row.team_id || index}
                            className="border-b border-amber-100/70 hover:bg-amber-50/60 transition-colors group"
                          >
                            <td className="py-3.5 px-2">
                              {index === 0 ? (
                                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-amber-400 text-slate-950 text-xs font-black shadow-xs">
                                  1
                                </span>
                              ) : index === 1 ? (
                                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-orange-100 border border-orange-300 text-orange-800 text-xs font-black">
                                  2
                                </span>
                              ) : index === 2 ? (
                                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-red-50 border border-red-200 text-red-700 text-xs font-black">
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
                                <div className="w-6 h-6 bg-amber-50 rounded-lg overflow-hidden flex items-center justify-center text-[10px] border border-amber-200 hidden sm:flex text-slate-700 font-black shrink-0">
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
                                <span className="truncate max-w-[90px] sm:max-w-none text-slate-900 group-hover:text-orange-600 transition-colors">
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
                            <td className="py-3.5 px-2 text-center font-bold text-red-600 font-mono tabular-nums">
                              {row.losses || 0}
                            </td>
                            <td className="py-3.5 px-2 text-center font-black text-orange-600 font-mono text-base tabular-nums">
                              {row.points || 0}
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

        {/* 3. SCHEDULE & REGISTRATION / MATCHES CTA */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 pb-12">
          <section className="xl:col-span-2 card-base p-6">
            <div className="flex justify-between items-center mb-5 pb-3 border-b border-amber-100">
              <h2 className="text-xl font-black tracking-tight text-slate-900 uppercase italic flex items-center gap-2">
                <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-amber-400 to-orange-600" />
                UPCOMING MATCHES
              </h2>
              <Link href="/fixtures">
                <button className="text-xs font-black text-orange-600 hover:text-orange-800 uppercase tracking-widest hidden sm:block">
                  View Full →
                </button>
              </Link>
            </div>

            <div className="flex gap-2 mb-5">
              {["SCHEDULED", "LIVE", "COMPLETED"].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setScheduleTab(tab.toLowerCase())}
                  className={`px-4 py-1.5 text-xs font-black rounded-lg transition-all duration-300 tracking-wider ${
                    scheduleTab === tab.toLowerCase()
                      ? "bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-sm"
                      : "bg-amber-50/70 text-slate-700 hover:text-orange-700 hover:bg-amber-100/70 border border-amber-200/70"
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
                  className="group flex flex-col sm:flex-row items-center justify-between p-4 bg-white border border-amber-200/80 hover:border-orange-400 rounded-2xl shadow-sm hover:shadow-md transition-all gap-4"
                >
                  <div className="w-full sm:w-1/4 text-center sm:text-left border-b sm:border-b-0 border-amber-100 pb-2 sm:pb-0">
                    <div className="inline-block px-2.5 py-0.5 rounded bg-amber-100 border border-amber-200 text-[10px] text-amber-900 font-black mb-1">
                      {formatDate(match.match_date)}
                    </div>
                    <div className="text-sm font-black text-slate-900 font-mono">
                      {formatTime(match.match_time)}
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-4 w-full sm:w-1/2">
                    <span className="font-extrabold text-xs md:text-sm hidden sm:block w-32 text-right text-slate-900 group-hover:text-orange-600 truncate">
                      {match.team_a?.name || "TBD"}
                    </span>
                    <div className="w-10 h-10 bg-amber-50 rounded-xl border border-amber-200 flex items-center justify-center text-slate-900 text-xs font-bold overflow-hidden shadow-sm group-hover:scale-105 transition-transform shrink-0">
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
                    {match.status === "completed" ? (
                      <span className="flex items-center gap-1.5 text-lg font-black font-mono tabular-nums shrink-0">
                        <span
                          className={
                            match.sets_team_a > match.sets_team_b
                              ? "text-emerald-600"
                              : "text-slate-400"
                          }
                        >
                          {match.sets_team_a ?? 0}
                        </span>
                        <span className="text-slate-300">-</span>
                        <span
                          className={
                            match.sets_team_b > match.sets_team_a
                              ? "text-emerald-600"
                              : "text-slate-400"
                          }
                        >
                          {match.sets_team_b ?? 0}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[10px] text-orange-700 font-black tracking-widest px-2.5 py-1 rounded bg-orange-50 border border-orange-200 shrink-0">
                        VS
                      </span>
                    )}
                    <div className="w-10 h-10 bg-amber-50 rounded-xl border border-amber-200 flex items-center justify-center text-slate-900 text-xs font-bold overflow-hidden shadow-sm group-hover:scale-105 transition-transform shrink-0">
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
                    <span className="font-extrabold text-xs md:text-sm hidden sm:block w-32 text-left text-slate-900 group-hover:text-orange-600 truncate">
                      {match.team_b?.name || "TBD"}
                    </span>
                  </div>
                  <div className="hidden sm:block sm:w-1/4" />
                </div>
              ))}
              {filteredMatches.length > 3 && (
                <div className="pt-4 flex justify-center">
                  <Link href="/fixtures">
                    <button className="px-6 py-2.5 bg-amber-50 hover:bg-amber-100 text-orange-700 text-xs font-black tracking-widest uppercase rounded-xl border border-amber-300 transition-colors shadow-sm">
                      See More Matches
                    </button>
                  </Link>
                </div>
              )}
            </div>
          </section>

          <section className="xl:col-span-1 relative rounded-3xl overflow-hidden shadow-xl border border-red-200 group bg-gradient-to-br from-red-700 via-orange-600 to-amber-500">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(254,240,138,0.3),transparent_55%)] z-10 pointer-events-none" />
            <div className="relative z-20 p-8 flex flex-col items-center justify-center h-full text-center min-h-[300px]">
              <div className="w-16 h-16 bg-amber-400 rounded-2xl flex items-center justify-center mb-6 shadow-lg shadow-slate-950/20 transform -rotate-6 group-hover:rotate-0 transition-transform duration-500">
                <Trophy className="w-8 h-8 text-slate-950" />
              </div>
              <h3 className="text-3xl font-black text-white italic mb-2 tracking-tight uppercase">
                {registrationOpen ? `${seasonLabel} OPEN` : "SEASON ARENA"}
              </h3>
              <p className="text-amber-100 text-xs font-black tracking-widest mb-8 uppercase">
                {registrationOpen
                  ? "ENTER PLAYER AUCTION POOL NOW"
                  : "EXPLORE TEAMS & MATCH SCHEDULE"}
              </p>
              <Link
                href={registrationOpen ? "/register" : "/fixtures"}
                className="w-full py-4 bg-white hover:bg-amber-50 text-slate-950 font-black uppercase tracking-widest rounded-xl shadow-lg transition-all hover:scale-[1.02] active:scale-95 text-sm"
              >
                {registrationOpen ? "REGISTER AS PLAYER" : "VIEW MATCHES"}
              </Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
