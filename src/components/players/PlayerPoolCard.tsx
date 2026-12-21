"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { Trophy, Medal } from "lucide-react";
import { cn } from "@/lib/utils";
import { getPlayerHonors, type PlayerSeasonEntry } from "@/lib/evl-honors";

export type PlayerPoolItem = {
  id: string;
  team_id?: string | null;
  full_name: string;
  photo_url?: string;
  jersey_number?: number | null;
  base_price?: number;
  sold_price?: number | null;
  previous_sold_price?: number | null;
  auction_status?: string;
  teams?: { id: string; name: string; logo_url?: string; owner_name?: string } | null;
  previous_team?: { id: string; name: string; logo_url?: string } | null;
  season_history?: PlayerSeasonEntry[] | null;
  currentBid?: number | null;
  matchesPlayed?: number;
};

function statusConfig(status: string) {
  if (status === "sold") {
    return {
      label: "SOLD",
      className: "bg-emerald-50 text-emerald-700 border-emerald-200 shadow-sm",
    };
  }
  if (status === "in_auction") {
    return {
      label: "AVAILABLE",
      className: "bg-red-50 text-red-700 border-red-200 shadow-sm animate-pulse",
    };
  }
  return {
    label: "UNSOLD",
    className: "bg-amber-50 text-amber-800 border-amber-200 shadow-sm",
  };
}

interface PlayerPoolCardProps {
  player: PlayerPoolItem;
  index?: number;
  onClick: () => void;
}

export function PlayerPoolCard({ player, index = 0, onClick }: PlayerPoolCardProps) {
  const status = player.auction_status || "unsold";
  const badge = statusConfig(status);
  const isSold = status === "sold";
  const teamName = player.teams?.name;
  const honors = getPlayerHonors(player.season_history, player.previous_team?.name);
  const honor = honors[0] || null;

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.4 }}
      whileHover={{ scale: 1.03, y: -6 }}
      onClick={onClick}
      className={cn(
        "group relative cursor-pointer rounded-2xl overflow-hidden",
        "bg-white",
        "border border-amber-200/80 hover:border-orange-400",
        "shadow-[0_12px_32px_-12px_rgba(234,88,12,0.12)]",
        "hover:shadow-[0_18px_36px_-12px_rgba(234,88,12,0.22)]",
        "transition-all duration-300"
      )}
    >
      <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-red-600" />
      <div className="absolute -top-16 -right-10 w-36 h-36 bg-amber-300/20 blur-3xl rounded-full group-hover:bg-orange-400/25 transition-colors pointer-events-none" />

      <div className="relative p-5 pt-4">
        <div className="flex justify-between items-start mb-3">
          <span
            className={cn(
              "text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md border",
              badge.className
            )}
          >
            {badge.label}
          </span>
          {player.jersey_number != null && (
            <span className="text-3xl font-black text-amber-900/15 group-hover:text-orange-600/35 font-display leading-none transition-colors">
              #{player.jersey_number}
            </span>
          )}
        </div>

        <div className="relative mx-auto w-28 h-28 mb-4">
          <div className="absolute inset-0 rounded-2xl bg-gradient-to-b from-amber-200/60 to-orange-100/50 blur-md opacity-70 group-hover:opacity-100 transition-opacity" />
          <div className="relative w-full h-full rounded-2xl border-2 border-amber-200 overflow-hidden bg-amber-50 flex items-center justify-center group-hover:border-orange-400 transition-colors shadow-sm">
            {player.photo_url && player.photo_url !== "placeholder" ? (
              <Image src={player.photo_url} alt={player.full_name} fill className="object-cover" sizes="112px" />
            ) : (
              <span className="text-3xl font-black text-orange-600 font-display">
                {player.full_name?.charAt(0) || "?"}
              </span>
            )}
          </div>
        </div>

        <h3 className="text-center text-lg font-black text-slate-900 uppercase tracking-tight mb-1 line-clamp-2">
          {player.full_name}
        </h3>

        {honor && (
          <div className="flex justify-center mb-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border shadow-sm",
                honor.tone === "winner"
                  ? "bg-gradient-to-r from-amber-100 to-yellow-100 border-amber-300 text-amber-900"
                  : "bg-gradient-to-r from-slate-100 to-orange-50 border-orange-300 text-slate-800"
              )}
            >
              {honor.tone === "winner" ? (
                <Trophy className="w-3 h-3 text-amber-600 shrink-0" />
              ) : (
                <Medal className="w-3 h-3 text-orange-600 shrink-0" />
              )}
              {honor.label}
            </span>
          </div>
        )}

        <div className="flex items-center justify-center gap-2 mb-4 min-h-[24px]">
          {player.teams?.logo_url ? (
            <div className="relative w-5 h-5 rounded overflow-hidden border border-slate-200">
              <Image src={player.teams.logo_url} alt="" fill className="object-cover" sizes="20px" />
            </div>
          ) : teamName ? (
            <span className="w-5 h-5 rounded bg-amber-100 flex items-center justify-center text-[10px] font-bold text-amber-900">
              {teamName.charAt(0)}
            </span>
          ) : null}
          <p className="text-xs font-bold text-slate-600 uppercase tracking-wider truncate max-w-[140px]">
            {teamName || (isSold ? "—" : "Free Agent")}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-amber-50/70 border border-amber-200/70 px-2 py-2.5 group-hover:border-amber-300 transition-colors">
            <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">Base</p>
            <p className="text-sm font-mono font-bold text-slate-900">{(player.base_price ?? 0).toLocaleString()} pts</p>
          </div>
          <div className="rounded-xl bg-orange-50/70 border border-orange-200/70 px-2 py-2.5 group-hover:border-orange-300 transition-colors">
            <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">Bid</p>
            <p className="text-sm font-mono font-bold text-orange-600">
              {player.currentBid != null ? `${player.currentBid.toLocaleString()} pts` : "—"}
            </p>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-slate-500">
          <span>Matches</span>
          <span className="text-slate-800 font-mono">{player.matchesPlayed ?? 0}</span>
        </div>
      </div>
    </motion.article>
  );
}
