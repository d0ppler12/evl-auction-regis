"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import type { PlayerPoolItem } from "./PlayerPoolCard";

export type PlayerDetail = PlayerPoolItem & {
  age?: number | null;
  wing_building?: string;
  jersey_size?: string;
  volleyball_experience?: string;
  previous_tournament_experience?: string;
};

interface PlayerDetailModalProps {
  player: PlayerDetail | null;
  onClose: () => void;
}

function statusBadge(status: string) {
  if (status === "sold")
    return {
      label: "SOLD",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  if (status === "in_auction")
    return {
      label: "AVAILABLE",
      cls: "bg-sky-50 text-sky-700 border-sky-200",
    };
  return {
    label: "UNSOLD",
    cls: "bg-orange-50 text-orange-700 border-orange-200",
  };
}

export function PlayerDetailModal({ player, onClose }: PlayerDetailModalProps) {
  useEffect(() => {
    if (!player) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [player, onClose]);

  const badge = player ? statusBadge(player.auction_status || "unsold") : null;

  return (
    <AnimatePresence>
      {player && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-md"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl border border-sky-200 bg-white shadow-2xl"
            initial={{ opacity: 0, scale: 0.92, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            transition={{ type: "spring", damping: 26, stiffness: 280 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={onClose}
              className="absolute top-4 right-4 z-20 p-2 rounded-full bg-white/90 border border-sky-200 text-slate-600 hover:text-slate-900 hover:bg-sky-50 transition-all shadow-sm"
              aria-label="Close"
            >
              <X className="w-6 h-6" />
            </button>

            {/* Hero */}
            <div className="relative overflow-hidden rounded-t-3xl px-6 sm:px-10 pt-10 pb-8 border-b border-sky-100 bg-gradient-to-br from-sky-50 via-white to-amber-50/70">
              {player.jersey_number != null && (
                <span className="absolute right-8 top-6 text-[120px] sm:text-[160px] font-black text-sky-900/[0.05] font-display leading-none select-none pointer-events-none">
                  {player.jersey_number}
                </span>
              )}

              <div className="relative flex flex-col sm:flex-row gap-8 items-center sm:items-end">
                <div className="relative shrink-0">
                  <div className="absolute -inset-2 bg-sky-300/30 blur-xl rounded-3xl" />
                  <div className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-2xl border-2 border-sky-200 overflow-hidden bg-sky-50 shadow-lg">
                    {player.photo_url && player.photo_url !== "placeholder" ? (
                      <Image
                        src={player.photo_url}
                        alt={player.full_name}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 33vw"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-5xl font-black text-sky-600 font-display">
                        {player.full_name?.charAt(0)}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex-1 text-center sm:text-left pb-2">
                  <span
                    className={`inline-block mb-3 text-xs font-black uppercase tracking-widest px-3 py-1 rounded-lg border ${badge?.cls}`}
                  >
                    {badge?.label}
                  </span>
                  <h2 className="text-3xl sm:text-4xl font-black text-slate-900 uppercase tracking-tight mb-2">
                    {player.full_name}
                  </h2>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-slate-700">
                    {player.teams?.logo_url && (
                      <div className="relative w-8 h-8 rounded overflow-hidden border border-slate-200">
                        <Image
                          src={player.teams.logo_url}
                          alt="Team logo"
                          fill
                          className="object-cover"
                          sizes="32px"
                        />
                      </div>
                    )}
                    <span className="font-bold text-sky-700 uppercase tracking-wider text-sm">
                      {player.teams?.name || "No Team"}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-4 mt-6 justify-center sm:justify-start">
                    <div className="px-5 py-3 rounded-xl bg-white border border-sky-200 shadow-sm">
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                        Base Price
                      </p>
                      <p className="text-xl font-mono font-black text-sky-700">
                        {(player.base_price ?? 0).toLocaleString()} PTS
                      </p>
                    </div>
                    <div className="px-5 py-3 rounded-xl bg-amber-50/80 border border-amber-200 shadow-sm">
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                        Current Bid
                      </p>
                      <p className="text-xl font-mono font-black text-amber-600">
                        {player.currentBid != null
                          ? `${player.currentBid.toLocaleString()} PTS`
                          : "—"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Details */}
            <div className="px-6 sm:px-10 py-8 space-y-8 bg-[#FFFDF9]">
              <div>
                <h3 className="text-xs font-black text-sky-700 uppercase tracking-[0.2em] mb-4">
                  Player Profile
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[
                    { label: "Age", value: player.age ?? "—" },
                    {
                      label: "Wing / Building",
                      value: player.wing_building || "—",
                    },
                    { label: "Jersey Size", value: player.jersey_size || "—" },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl bg-white border border-sky-100 p-4 hover:border-sky-300 transition-colors shadow-sm"
                    >
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">
                        {item.label}
                      </p>
                      <p className="text-sm font-bold text-slate-900">
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {player.teams?.owner_name && (
                <div className="rounded-2xl bg-sky-50/70 border border-sky-200 p-5">
                  <p className="text-[10px] font-bold text-sky-700 uppercase tracking-widest mb-2">
                    Team
                  </p>
                  <p className="text-slate-800 text-sm leading-relaxed font-semibold">
                    &ldquo;{player.teams.name}&rdquo;
                  </p>
                </div>
              )}

              <div>
                <h3 className="text-xs font-black text-sky-700 uppercase tracking-[0.2em] mb-4">
                  Season Stats
                </h3>
                <div className="rounded-2xl bg-gradient-to-br from-sky-50 to-amber-50 border border-sky-200 p-8 text-center max-w-xs shadow-sm">
                  <p className="text-5xl font-black font-mono text-slate-900 mb-1">
                    {player.matchesPlayed ?? 0}
                  </p>
                  <p className="text-xs font-bold text-slate-600 uppercase tracking-widest">
                    Matches Played
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
