"use client";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface PlayerCardProps {
  player: any;
  index?: number;
  className?: string;
  onClick?: () => void;
}

export function PlayerCard({ player, index = 0, className, onClick }: PlayerCardProps) {
  const isSold = player.auction_status === "sold";
  const isLive = player.auction_status === "in_auction";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      whileHover={{ y: -4 }}
      onClick={onClick}
      className={cn(
        "cursor-pointer group rounded-2xl overflow-hidden transition-all bg-white border shadow-[0_12px_32px_-12px_rgba(234,88,12,0.12)]",
        isLive
          ? "border-orange-500 ring-2 ring-orange-500/40"
          : "border-amber-200/80 hover:border-orange-300",
        className
      )}
    >
      <div className="p-5 flex flex-col items-center">
        {/* Status Badge */}
        {isSold && (
          <div className="self-end mb-2 bg-emerald-500 text-white text-[11px] font-bold px-3 py-1 rounded-lg">
            SOLD
          </div>
        )}
        {isLive && (
          <div className="self-end mb-2 bg-red-600 text-white text-[11px] font-bold px-3 py-1 rounded-lg animate-pulse">
            LIVE
          </div>
        )}

        {/* Player Image */}
        <div className="w-20 h-20 rounded-full bg-amber-50 border-2 border-amber-200 mb-4 overflow-hidden flex items-center justify-center">
          {player.photo_url && player.photo_url !== "placeholder" ? (
            <img src={player.photo_url} alt={player.full_name} className="w-full h-full object-cover" />
          ) : (
            <span className="text-slate-500 text-xs font-bold uppercase">Photo</span>
          )}
        </div>

        {/* Player Name */}
        <h3 className="text-lg font-display font-bold text-slate-900 mb-1 text-center">
          {player.full_name}
        </h3>

        {/* Role Badge */}
        <div className="px-3 py-1 bg-amber-100 rounded-lg border border-amber-200 mb-4">
          <p className="text-xs text-amber-900 font-bold tracking-wide uppercase">
            Player
          </p>
        </div>

        {/* Price Info */}
        <div className="w-full pt-4 border-t border-slate-100 space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-slate-500 text-xs uppercase tracking-wider font-bold">Base</span>
            <span className="font-mono font-bold text-slate-900">{player.base_price?.toLocaleString() ?? 0} pts</span>
          </div>

          {isSold && player.teams && (
            <>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 text-xs uppercase tracking-wider font-bold">Team</span>
                <span className="font-bold text-slate-800 text-xs bg-amber-50 px-2 py-1 rounded-lg truncate max-w-[120px]">
                  {player.teams.name}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 text-xs uppercase tracking-wider font-bold">Sold</span>
                <span className="font-bold text-amber-600 font-mono text-base">
                  {player.sold_price?.toLocaleString()} pts
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
