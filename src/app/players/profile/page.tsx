"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import Navbar from "@/components/navbar";
import {
  User,
  ShieldCheck,
  Shirt,
  Award,
  Activity,
  History,
  Calendar,
  Clock,
  Trophy,
  Medal,
} from "lucide-react";
import { getPlayerHonors } from "@/lib/evl-honors";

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
    const hours = parseInt(match[1], 10);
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

export default function PlayerProfilePage() {
  const router = useRouter();
  const [player, setPlayer] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchProfile() {
      try {
        const res = await fetch("/api/players/me");
        if (res.ok) {
          const data = await res.json();
          setPlayer(data.player);
        } else {
          router.push("/players/login");
        }
      } catch (err) {
        router.push("/players/login");
      } finally {
        setLoading(false);
      }
    }
    fetchProfile();
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFFBF5] flex items-center justify-center">
        <div className="space-y-4 text-center">
          <div className="w-16 h-16 border-4 border-amber-100 border-t-orange-600 rounded-full animate-spin mx-auto" />
          <p className="text-orange-700 text-sm font-bold uppercase tracking-widest animate-pulse">
            Loading Workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!player) return null;

  const isSold = player.auction_status === "sold";
  const inAuction = player.auction_status === "in_auction";
  const isUnsold = player.auction_status === "unsold" || !player.auction_status;
  const isRegistered = Boolean(player.confirmed_season);
  const isApproved = player.status === "approved";
  const entry = !isRegistered
    ? {
        badge: "Not Registered",
        title: "Not Registered This Season",
        text: "Confirm your entry to join this season's auction pool.",
      }
    : isApproved
      ? {
          badge: "Approved",
          title: "Ready for Auction Pool",
          text: "You are now eligible for the EVL auction and team selection process!",
        }
      : player.status === "rejected"
        ? {
            badge: "Not Approved",
            title: "Entry Not Approved",
            text: "Please contact the EVL coordinators about your registration.",
          }
        : {
            badge: "Pending Approval",
            title: "Waiting for Approval",
            text: "Your registration is saved. You join the auction pool once an admin approves it.",
          };
  const isEntryActive = isRegistered && isApproved;
  const honors = getPlayerHonors(player.season_history, player.previous_team?.name);
  const honor = honors[0] || null;

  return (
    <div className="min-h-screen bg-[#FFFBF5] text-slate-900 overflow-x-hidden font-sans selection:bg-amber-300 relative">
      {/* Ambient Daytime Glows */}
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/4 w-[600px] h-[500px] bg-amber-300/20 blur-[130px] rounded-full" />
        <div className="absolute bottom-0 right-0 w-[500px] h-[400px] bg-orange-200/25 blur-[120px] rounded-full" />
      </div>

      {/* Profile Navbar */}
      <Navbar />

      {/* Main Content Space */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* Column 1: Athlete Card */}
          <div className="lg:col-span-1 space-y-6">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              className={`relative rounded-3xl overflow-hidden p-6 border bg-white ${
                isSold
                  ? "border-amber-300 shadow-[0_15px_35px_-10px_rgba(245,158,11,0.25)]"
                  : "border-amber-200 shadow-[0_15px_35px_-10px_rgba(234,88,12,0.15)]"
              } transition-all flex flex-col items-center text-center`}
            >
              <div
                className={`absolute top-0 left-0 w-full h-1.5 ${
                  isSold
                    ? "bg-gradient-to-r from-amber-400 to-orange-500"
                    : "bg-gradient-to-r from-amber-400 via-orange-500 to-red-600"
                }`}
              />
              <div className="absolute top-4 right-4 z-20 flex gap-2">
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider border px-2.5 py-1 rounded-full ${
                    isEntryActive
                      ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                      : "bg-amber-50 border-amber-200 text-amber-800"
                  }`}
                >
                  {isEntryActive ? (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  ) : (
                    <Clock className="w-3.5 h-3.5" />
                  )}
                  {entry.badge}
                </span>
              </div>

              {/* Player Image Frame */}
              <div className="mt-8 mb-6 relative">
                <div
                  className={`w-32 h-32 rounded-full overflow-hidden border-2 ${
                    isSold ? "border-amber-400" : "border-orange-400"
                  } bg-amber-50 flex items-center justify-center shadow-md`}
                >
                  {player.photo_url && player.photo_url !== "placeholder" ? (
                    <img
                      src={player.photo_url}
                      alt={player.full_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-16 h-16 text-orange-400" />
                  )}
                </div>
              </div>

              <h2 className="text-2xl font-black text-slate-900 italic tracking-tight uppercase leading-tight mb-3">
                {player.full_name}
              </h2>

              {honor && (
                <div className="mb-4">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black uppercase tracking-wider border shadow-sm ${
                      honor.tone === "winner"
                        ? "bg-gradient-to-r from-amber-100 to-yellow-100 border-amber-300 text-amber-900"
                        : "bg-gradient-to-r from-slate-100 to-orange-50 border-orange-300 text-slate-800"
                    }`}
                  >
                    {honor.tone === "winner" ? (
                      <Trophy className="w-3.5 h-3.5 text-amber-600" />
                    ) : (
                      <Medal className="w-3.5 h-3.5 text-orange-600" />
                    )}
                    {honor.label}
                  </span>
                </div>
              )}

              <div className="w-full grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 mb-2 text-left">
                <div className="bg-amber-50/70 border border-amber-200/70 rounded-2xl p-4">
                  <span className="block text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">
                    Base Price
                  </span>
                  <span className="text-base font-black text-orange-700 font-mono">
                    {player.base_price ?? 0} PTS
                  </span>
                </div>
                <div className="bg-orange-50/70 border border-orange-200/70 rounded-2xl p-4">
                  <span className="block text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">
                    Jersey Size
                  </span>
                  <span className="text-base font-black text-slate-900 font-mono">
                    {player.jersey_size || "—"}
                  </span>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Column 2 & 3 */}
          <div className="lg:col-span-2 space-y-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="relative rounded-3xl overflow-hidden p-6 lg:p-8 bg-white border border-amber-200/80 shadow-[0_12px_32px_-12px_rgba(234,88,12,0.12)]"
            >
              <h3 className="text-xs font-black text-slate-500 tracking-widest uppercase mb-4 flex items-center gap-2">
                <Activity className="w-4 h-4 text-orange-600" /> Auction Draft
                Status
              </h3>

              {isSold && player.teams && (
                <div className="space-y-6">
                  <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row justify-between items-center gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 bg-white border border-amber-300 rounded-2xl flex items-center justify-center font-black text-xl text-amber-600 shadow-sm overflow-hidden">
                        {player.teams.logo_url ? (
                          <img
                            src={player.teams.logo_url}
                            alt={player.teams.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          player.teams.name.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div>
                        <span className="inline-flex items-center text-[10px] font-black uppercase tracking-wider bg-emerald-500 text-white px-2.5 py-0.5 rounded mb-1">
                          Drafted &amp; Sold
                        </span>
                        <h4 className="text-2xl font-black text-slate-900 italic uppercase">
                          {player.teams.name}
                        </h4>
                        <p className="text-xs font-medium text-slate-600">
                          Team Franchise Owner:{" "}
                          <span className="text-slate-900 font-bold">
                            {player.teams.owner_name}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">
                        Purchase Bid
                      </span>
                      <span className="text-3xl font-black text-amber-600 font-mono">
                        ₹{player.sold_price}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Congratulations! You have been drafted into the{" "}
                    <strong className="text-slate-900">{player.teams.name}</strong>{" "}
                    roster. Your training slot schedules and match details will
                    update directly here.
                  </p>
                </div>
              )}

              {inAuction && (
                <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-rose-600 text-xs font-black uppercase tracking-widest">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                      Live in Auction Block
                    </div>
                    <h4 className="text-xl font-black text-slate-900 italic uppercase mt-2">
                      Active Roster Bidding
                    </h4>
                    <p className="text-xs text-slate-600">
                      Teams are currently bidding on your profile. Watch the
                      Live Center page!
                    </p>
                  </div>
                  <Link href="/auction">
                    <button className="px-5 py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs uppercase rounded-xl transition-all shadow-md shadow-rose-500/25">
                      Go To Live Auction
                    </button>
                  </Link>
                </div>
              )}

              {isUnsold && (
                <div className="space-y-4">
                  <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row justify-between items-center gap-4">
                    <div>
                      <span className="inline-flex items-center text-[10px] font-black tracking-wider bg-amber-100 border border-amber-200 text-amber-900 px-2.5 py-0.5 rounded mb-1">
                        {isEntryActive ? "Active Pool" : entry.badge}
                      </span>
                      <h4 className="text-xl font-black text-slate-900 italic uppercase mt-1">
                        {entry.title}
                      </h4>
                      <p className="text-xs text-slate-600 mt-1">
                        {entry.text}
                      </p>
                    </div>
                    {isRegistered ? (
                      <div className="text-right">
                        <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">
                          Opening Bid
                        </span>
                        <span className="text-2xl font-black text-orange-600 font-mono">
                          {player.base_price ?? 0} PTS
                        </span>
                      </div>
                    ) : (
                      <Link
                        href={`/register?email=${encodeURIComponent(player.email || "")}`}
                        className="shrink-0 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-black uppercase tracking-wider shadow-md"
                      >
                        Register Now
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="bg-white border border-amber-200/80 rounded-3xl p-6 shadow-sm"
              >
                <h3 className="text-xs font-black text-slate-500 tracking-widest uppercase mb-5 flex items-center gap-2">
                  <User className="w-4 h-4 text-orange-600" /> Personal &amp; Athletic
                  Specs
                </h3>

                <div className="space-y-4 text-sm">
                  <div className="flex justify-between py-2.5 border-b border-slate-100">
                    <span className="text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                      Age
                    </span>
                    <span className="text-slate-900 font-semibold">
                      {player.age || "—"} Years
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5 border-b border-slate-100">
                    <span className="text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                      Location Wing/Flat
                    </span>
                    <span className="text-slate-900 font-semibold">
                      {player.wing_building || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5 border-b border-slate-100">
                    <span className="text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                      Phone Number
                    </span>
                    <span className="text-slate-900 font-semibold">
                      {player.phone_number || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5 border-b border-slate-100">
                    <span className="text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                      Email Address
                    </span>
                    <span className="text-slate-900 font-semibold truncate max-w-[180px]">
                      {player.email || "—"}
                    </span>
                  </div>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.3 }}
                className="bg-white border border-amber-200/80 rounded-3xl p-6 shadow-sm"
              >
                <h3 className="text-xs font-black text-slate-500 tracking-widest uppercase mb-5 flex items-center gap-2">
                  <Shirt className="w-4 h-4 text-orange-600" /> Jersey Specs
                </h3>

                <div className="space-y-4 text-sm">
                  <div className="flex justify-between py-2.5 border-b border-slate-100">
                    <span className="text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                      Jersey Back Name
                    </span>
                    <span className="text-slate-900 font-semibold">
                      {player.jersey_name || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5 border-b border-slate-100">
                    <span className="text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                      Jersey Chosen Size
                    </span>
                    <span className="text-slate-900 font-semibold">
                      {player.jersey_size || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5 border-b border-slate-100">
                    <span className="text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                      Jersey Number
                    </span>
                    <span className="text-slate-900 font-semibold font-mono">
                      #{player.jersey_number ?? "—"}
                    </span>
                  </div>
                </div>
              </motion.div>
            </div>

            {player.previous_team && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.35 }}
                className="relative rounded-3xl overflow-hidden bg-white border border-amber-200/80 shadow-[0_12px_32px_-12px_rgba(234,88,12,0.12)]"
              >
                <div
                  className="h-1.5 w-full"
                  style={{
                    backgroundColor: player.previous_team.color_theme || "#EA580C",
                  }}
                />
                <div className="p-6 lg:p-8 space-y-6">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h3 className="text-xs font-black text-slate-500 tracking-widest uppercase flex items-center gap-2">
                      <History className="w-4 h-4 text-orange-600" /> Previous
                      Tournament Franchise &amp; History
                    </h3>
                    {Array.isArray(player.previous_matches) &&
                      player.previous_matches.some(
                        (m: any) => m.status === "completed"
                      ) && (() => {
                        const completed = player.previous_matches.filter(
                          (m: any) => m.status === "completed"
                        );
                        const wins = completed.filter((m: any) => {
                          const isA = m.team_a_id === player.previous_team_id;
                          return isA
                            ? m.sets_team_a > m.sets_team_b
                            : m.sets_team_b > m.sets_team_a;
                        }).length;
                        const losses = completed.length - wins;
                        return (
                          <span className="text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-orange-700">
                            Record: {wins}W - {losses}L ({completed.length} Played)
                          </span>
                        );
                      })()}
                  </div>

                  {/* Previous Team Banner */}
                  <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-50/80 via-white to-orange-50/60 border border-amber-200/80 flex flex-col sm:flex-row justify-between items-center gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 bg-white border border-amber-200 rounded-2xl flex items-center justify-center font-black text-xl text-orange-700 shadow-sm overflow-hidden shrink-0">
                        {player.previous_team.logo_url ? (
                          <img
                            src={player.previous_team.logo_url}
                            alt={player.previous_team.name}
                            className="w-full h-full object-contain p-1"
                          />
                        ) : (
                          player.previous_team.name.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="inline-flex items-center text-[10px] font-black uppercase tracking-wider bg-amber-100 border border-amber-200 text-amber-800 px-2.5 py-0.5 rounded">
                            Previous Season Team
                          </span>
                          {honor && (
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded border ${
                                honor.tone === "winner"
                                  ? "bg-gradient-to-r from-amber-200/80 to-yellow-100 border-amber-400 text-amber-950"
                                  : "bg-gradient-to-r from-slate-200/70 to-orange-50 border-orange-300 text-slate-900"
                              }`}
                            >
                              {honor.tone === "winner" ? (
                                <Trophy className="w-3 h-3 text-amber-700" />
                              ) : (
                                <Medal className="w-3 h-3 text-orange-700" />
                              )}
                              {honor.label}
                            </span>
                          )}
                        </div>
                        <h4 className="text-xl sm:text-2xl font-black text-slate-900 italic uppercase leading-tight">
                          {player.previous_team.name}
                        </h4>
                        <p className="text-xs font-medium text-slate-600">
                          Owner:{" "}
                          <span className="text-slate-900 font-bold">
                            {player.previous_team.owner_name || "—"}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="text-center sm:text-right bg-white/90 border border-amber-200 rounded-2xl px-5 py-3 shadow-sm shrink-0">
                      <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">
                        Previous Auction Price
                      </span>
                      <span className="text-2xl font-black text-amber-600 font-mono">
                        {player.previous_sold_price != null
                          ? `₹${Number(player.previous_sold_price).toLocaleString()}`
                          : "—"}
                      </span>
                    </div>
                  </div>

                  {/* Past Matches */}
                  <div>
                    <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-500 mb-3 flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-amber-500" /> Past
                      Matches ({player.previous_matches?.length || 0})
                    </h4>

                    {!player.previous_matches ||
                    player.previous_matches.length === 0 ? (
                      <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs font-medium text-slate-500">
                        No past match records found for {player.previous_team.name}.
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                        {player.previous_matches.map((m: any) => {
                          const isTeamA = m.team_a_id === player.previous_team_id;
                          const isCompleted = m.status === "completed";
                          const teamAWon =
                            isCompleted && m.sets_team_a > m.sets_team_b;
                          const teamBWon =
                            isCompleted && m.sets_team_b > m.sets_team_a;
                          const didPrevTeamWin = isTeamA ? teamAWon : teamBWon;

                          return (
                            <div
                              key={m.id}
                              className="p-3.5 sm:p-4 rounded-2xl bg-amber-50/40 hover:bg-amber-50/80 border border-amber-200/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500 shrink-0">
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5 text-orange-600" />
                                  {formatDate(m.match_date)}
                                </span>
                                {m.match_time && (
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="w-3.5 h-3.5 text-amber-500" />
                                    {formatTime(m.match_time)}
                                  </span>
                                )}
                                {m.match_type && m.match_type !== "league" && (
                                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-black uppercase">
                                    {m.bracket_round || m.match_type}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-between sm:justify-center gap-3 flex-1 min-w-0">
                                <div className="flex items-center gap-2 min-w-0 flex-1 justify-end">
                                  <span
                                    className={`text-xs sm:text-sm font-black uppercase truncate ${
                                      isTeamA
                                        ? "text-orange-700"
                                        : "text-slate-700"
                                    }`}
                                  >
                                    {m.team_a?.name || "TBD"}
                                  </span>
                                  {m.team_a?.logo_url && (
                                    <img
                                      src={m.team_a.logo_url}
                                      alt=""
                                      className="w-6 h-6 object-contain shrink-0"
                                    />
                                  )}
                                </div>

                                <div className="px-3 py-1 rounded-xl bg-white border border-amber-200 font-mono font-black text-sm text-slate-900 shrink-0 shadow-xs">
                                  {isCompleted
                                    ? `${m.sets_team_a} - ${m.sets_team_b}`
                                    : "VS"}
                                </div>

                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                  {m.team_b?.logo_url && (
                                    <img
                                      src={m.team_b.logo_url}
                                      alt=""
                                      className="w-6 h-6 object-contain shrink-0"
                                    />
                                  )}
                                  <span
                                    className={`text-xs sm:text-sm font-black uppercase truncate ${
                                      !isTeamA
                                        ? "text-orange-700"
                                        : "text-slate-700"
                                    }`}
                                  >
                                    {m.team_b?.name || "TBD"}
                                  </span>
                                </div>
                              </div>

                              <div className="flex justify-end shrink-0">
                                {isCompleted ? (
                                  <span
                                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${
                                      didPrevTeamWin
                                        ? "bg-emerald-100 text-emerald-700 border border-emerald-200"
                                        : "bg-rose-100 text-rose-700 border border-rose-200"
                                    }`}
                                  >
                                    {didPrevTeamWin ? "WON" : "LOST"}
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600">
                                    {m.status}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {(player.volleyball_experience ||
              player.previous_tournament_experience) && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.4 }}
                className="p-6 rounded-3xl bg-white border border-amber-200/80 space-y-2 text-sm text-slate-700 shadow-sm"
              >
                <h4 className="text-[10px] font-black uppercase text-slate-500 tracking-widest flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-amber-500" /> Career &amp;
                  Tournament Experience
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <div>
                    <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">
                      Playing Experience
                    </span>
                    <p className="text-slate-800 text-xs leading-relaxed font-medium">
                      {player.volleyball_experience || "No profile logs"}
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
