"use client";

import { motion } from "framer-motion";
import type { TeamLimit } from "@/lib/max-bid";

type Team = {
  id: string;
  name: string;
  logo_url?: string;
  purse_remaining?: number;
  color_theme?: string;
};

interface AuctionTeamsPanelProps {
  teams: Team[];
  teamLimits: Map<string, TeamLimit>;
  squadSize: number;
  activeTeamId: string | null;
  selectedTeamId: string;
  onSelectTeam: (id: string) => void;
  currentBid?: number;
}

export function AuctionTeamsPanel({
  teams,
  teamLimits,
  squadSize,
  activeTeamId,
  selectedTeamId,
  onSelectTeam,
  currentBid,
}: AuctionTeamsPanelProps) {
  return (
    <div className="flex flex-col h-full xl:min-h-[calc(100vh-10rem)] rounded-2xl border border-amber-200 bg-white overflow-hidden shadow-sm">
      <div className="p-4 border-b border-amber-100 shrink-0 bg-amber-50/50">
        <h2 className="text-sm font-black text-slate-900 uppercase tracking-[0.2em]">Franchises</h2>
        <p className="text-xs text-slate-500 mt-0.5 font-semibold">Tap to place bids</p>
      </div>
      <div className="flex-1 overflow-y-auto p-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 content-start gap-2">
        {teams.length === 0 ? (
          <p className="col-span-full text-center text-slate-500 text-sm py-8">No teams yet</p>
        ) : (
          teams.map((t) => {
            const isLeading = activeTeamId === t.id;
            const isSelected = selectedTeamId === t.id;
            const displayedPurse = isLeading ? (t.purse_remaining ?? 0) - (currentBid || 0) : t.purse_remaining ?? 0;
            const limit = teamLimits.get(t.id);
            const maxBid = limit?.maxBid ?? null;
            return (
              <motion.button
                key={t.id}
                type="button"
                onClick={() => onSelectTeam(t.id)}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={`w-full text-left rounded-xl border p-3 transition-all ${
                  isLeading
                    ? "border-emerald-400 bg-emerald-50 shadow-sm"
                    : isSelected
                    ? "border-orange-400 bg-amber-50"
                    : "border-slate-200 bg-white hover:border-amber-300 hover:bg-amber-50/40"
                }`}
              >
                <div className="flex items-center gap-3">
                  {t.logo_url ? (
                    <img src={t.logo_url} alt="" className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
                  ) : (
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center font-black text-sm text-white border border-slate-200"
                      style={{ backgroundColor: t.color_theme || "#ea580c" }}
                    >
                      {t.name?.charAt(0)}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-900 text-sm truncate">{t.name}</p>
                    <p className="text-xs font-mono font-bold text-emerald-600">
                      {displayedPurse.toLocaleString()} pts left
                    </p>
                    <p className="text-xs font-bold text-slate-700">
                      {maxBid === null ? "Squad full" : `Max bid ${maxBid.toLocaleString()}`}
                      <span className="font-semibold text-slate-500">
                        {" "}
                        · {limit?.playerCount ?? 0}/{squadSize}
                      </span>
                    </p>
                  </div>
                  {isLeading && (
                    <span className="shrink-0 px-2 py-0.5 text-[9px] font-black bg-emerald-500 text-white rounded animate-pulse">
                      BID
                    </span>
                  )}
                </div>
              </motion.button>
            );
          })
        )}
      </div>
    </div>
  );
}
