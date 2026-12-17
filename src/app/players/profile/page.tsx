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
} from "lucide-react";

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
      <div className="min-h-screen bg-[#FFFDF9] flex items-center justify-center">
        <div className="space-y-4 text-center">
          <div className="w-16 h-16 border-4 border-sky-100 border-t-sky-600 rounded-full animate-spin mx-auto" />
          <p className="text-sky-700 text-sm font-bold uppercase tracking-widest animate-pulse">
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

  return (
    <div className="min-h-screen bg-[#FFFDF9] text-slate-900 overflow-x-hidden font-sans selection:bg-amber-200 relative">
      {/* Ambient Daytime Glows */}
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/4 w-[600px] h-[500px] bg-sky-200/40 blur-[130px] rounded-full" />
        <div className="absolute bottom-0 right-0 w-[500px] h-[400px] bg-amber-200/40 blur-[120px] rounded-full" />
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
                  : "border-sky-200 shadow-[0_15px_35px_-10px_rgba(2,132,199,0.15)]"
              } transition-all flex flex-col items-center text-center`}
            >
              <div
                className={`absolute top-0 left-0 w-full h-1.5 ${
                  isSold
                    ? "bg-gradient-to-r from-amber-400 to-orange-500"
                    : "bg-gradient-to-r from-sky-500 to-cyan-400"
                }`}
              />
              <div className="absolute top-4 right-4 z-20 flex gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-emerald-50 border border-emerald-200 text-emerald-700 px-2.5 py-1 rounded-full">
                  <ShieldCheck className="w-3.5 h-3.5" /> Approved
                </span>
              </div>

              {/* Player Image Frame */}
              <div className="mt-8 mb-6 relative">
                <div
                  className={`w-32 h-32 rounded-full overflow-hidden border-2 ${
                    isSold ? "border-amber-400" : "border-sky-400"
                  } bg-sky-50 flex items-center justify-center shadow-md`}
                >
                  {player.photo_url && player.photo_url !== "placeholder" ? (
                    <img
                      src={player.photo_url}
                      alt={player.full_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-16 h-16 text-sky-400" />
                  )}
                </div>
              </div>

              <h2 className="text-2xl font-black text-slate-900 italic tracking-tight uppercase leading-tight mb-4">
                {player.full_name}
              </h2>

              <div className="w-full grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 mb-2 text-left">
                <div className="bg-sky-50/70 border border-sky-100 rounded-2xl p-4">
                  <span className="block text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">
                    Base Price
                  </span>
                  <span className="text-base font-black text-sky-700 font-mono">
                    {player.base_price ?? 0} PTS
                  </span>
                </div>
                <div className="bg-amber-50/70 border border-amber-100 rounded-2xl p-4">
                  <span className="block text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">
                    Jersey Size
                  </span>
                  <span className="text-base font-black text-slate-900 font-mono">
                    {player.jersey_size || "M"}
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
              className="relative rounded-3xl overflow-hidden p-6 lg:p-8 bg-white border border-sky-200/80 shadow-[0_10px_30px_-10px_rgba(2,132,199,0.12)]"
            >
              <h3 className="text-xs font-black text-slate-500 tracking-widest uppercase mb-4 flex items-center gap-2">
                <Activity className="w-4 h-4 text-sky-600" /> Auction Draft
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
                  <div className="p-5 rounded-2xl bg-sky-50 border border-sky-200 flex flex-col sm:flex-row justify-between items-center gap-4">
                    <div>
                      <span className="inline-flex items-center text-[10px] font-black tracking-wider bg-sky-100 border border-sky-200 text-sky-700 px-2.5 py-0.5 rounded mb-1">
                        Active Pool
                      </span>
                      <h4 className="text-xl font-black text-slate-900 italic uppercase mt-1">
                        Ready for Auction Pool
                      </h4>
                      <p className="text-xs text-slate-600 mt-1">
                        You are now eligible for the EVL Summer Smash auction and
                        team selection process!
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">
                        Opening Bid
                      </span>
                      <span className="text-2xl font-black text-sky-700 font-mono">
                        {player.base_price ?? 0} PTS
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="bg-white border border-sky-200/80 rounded-3xl p-6 shadow-sm"
              >
                <h3 className="text-xs font-black text-slate-500 tracking-widest uppercase mb-5 flex items-center gap-2">
                  <User className="w-4 h-4 text-sky-600" /> Personal &amp; Athletic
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
                className="bg-white border border-sky-200/80 rounded-3xl p-6 shadow-sm"
              >
                <h3 className="text-xs font-black text-slate-500 tracking-widest uppercase mb-5 flex items-center gap-2">
                  <Shirt className="w-4 h-4 text-sky-600" /> Jersey Specs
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
                      #{player.jersey_number || "—"}
                    </span>
                  </div>
                </div>
              </motion.div>
            </div>

            {(player.volleyball_experience ||
              player.previous_tournament_experience) && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.4 }}
                className="p-6 rounded-3xl bg-white border border-sky-200/80 space-y-2 text-sm text-slate-700 shadow-sm"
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
