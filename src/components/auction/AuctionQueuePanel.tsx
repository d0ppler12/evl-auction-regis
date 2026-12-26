"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Search, Shuffle, Undo2 } from "lucide-react";
import { formatPoints } from "@/lib/auction-summary";
import { toPhotoThumbUrl } from "@/lib/photo-thumb";

type Player = {
  id: string;
  full_name: string;
  photo_url?: string;
  jersey_number?: number | null;
  base_price?: number;
  auction_status?: string;
  team_id?: string | null;
  sold_price?: number | null;
};

function PlayerThumb({ player }: { player: Player }) {
  return (
    <div className="w-12 h-12 rounded-lg border border-amber-200 bg-amber-50 overflow-hidden shrink-0 flex items-center justify-center">
      {player.photo_url && player.photo_url !== "placeholder" ? (
        <img src={toPhotoThumbUrl(player.photo_url)} alt="" loading="lazy" className="w-full h-full object-cover" />
      ) : (
        <span className="text-lg font-black text-orange-600">{player.full_name?.charAt(0)}</span>
      )}
    </div>
  );
}

interface AuctionQueuePanelProps {
  players: Player[];
  teams: Array<{ id: string; name: string }>;
  livePlayerId: string | null;
  search: string;
  onSearchChange: (v: string) => void;
  onSetLive: (id: string) => void;
  onShuffle: () => void;
  onUndoSale: (id: string) => void;
}

export function AuctionQueuePanel({
  players,
  teams,
  livePlayerId,
  search,
  onSearchChange,
  onSetLive,
  onShuffle,
  onUndoSale,
}: AuctionQueuePanelProps) {
  const [tab, setTab] = useState<"queue" | "sold">("queue");
  const queue = players.filter(
    (p) => p.auction_status !== "sold" && (p as { status?: string }).status === "approved"
  );
  const sold = players
    .filter((p) => p.auction_status === "sold")
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
  const q = search.toLowerCase();
  const filtered = (tab === "sold" ? sold : queue).filter(
    (p) =>
      p.full_name?.toLowerCase().includes(q) ||
      String(p.jersey_number ?? "").includes(q)
  );

  return (
    <div className="flex flex-col max-h-[75vh] md:max-h-none md:h-full md:min-h-[420px] lg:min-h-[calc(100vh-10rem)] rounded-2xl border border-amber-200 bg-white overflow-hidden shadow-sm">
      <div className="p-4 border-b border-amber-100 shrink-0 bg-amber-50/50">
        <div className="flex justify-between items-center mb-3 min-h-[2.25rem]">
          <h2 className="text-sm font-black text-slate-900 uppercase tracking-[0.2em]">
            {tab === "sold" ? "Sold players" : "Player Queue"}
          </h2>
          {tab === "queue" && (
            <button
              type="button"
              onClick={onShuffle}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-amber-200 text-xs font-bold text-slate-700 hover:text-orange-700 hover:border-orange-300 transition-all shadow-sm"
            >
              <Shuffle className="w-3.5 h-3.5" /> Shuffle
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1 p-1 mb-3 rounded-xl bg-amber-100/70">
          {(["queue", "sold"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={tab === value}
              onClick={() => setTab(value)}
              className={`py-2 rounded-lg text-xs font-bold transition-colors ${
                tab === value
                  ? "bg-white text-orange-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {value === "queue" ? `Remaining (${queue.length})` : `Sold (${sold.length})`}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search players..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
        {filtered.length === 0 ? (
          <p className="text-center text-slate-500 text-sm py-8">
            {tab === "queue" ? "No players in queue" : q ? "No sold players found" : "No players sold yet"}
          </p>
        ) : tab === "sold" ? (
          filtered.map((p) => (
            <div key={p.id} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
              <PlayerThumb player={p} />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-slate-900 text-sm truncate">{p.full_name}</p>
                <p className="text-xs text-slate-600 truncate">
                  {teams.find((t) => t.id === p.team_id)?.name ?? "No team"}
                </p>
                <p className="text-xs font-bold text-orange-700">{formatPoints(p.sold_price)}</p>
              </div>
              <button
                type="button"
                onClick={() => onUndoSale(p.id)}
                aria-label={`Undo the sale of ${p.full_name}`}
                className="shrink-0 flex items-center gap-1 px-2.5 py-2 rounded-lg border border-red-200 text-xs font-bold text-red-700 hover:bg-red-50 transition-colors"
              >
                <Undo2 className="w-4 h-4" /> Undo
              </button>
            </div>
          ))
        ) : (
          filtered.map((p, i) => {
            const isLive = livePlayerId === p.id;
            return (
              <motion.div
                key={p.id}
                layout
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.02 }}
                whileHover={{ scale: 1.02 }}
                className={`relative rounded-xl border p-3 cursor-pointer transition-all ${
                  isLive
                    ? "border-orange-500 bg-amber-50 shadow-md shadow-orange-500/15"
                    : "border-slate-200 bg-white hover:border-amber-300 hover:bg-amber-50/40"
                }`}
                onClick={() => onSetLive(p.id)}
              >
                {isLive && (
                  <span className="absolute -top-1 -right-1 px-2 py-0.5 text-[9px] font-black bg-red-600 text-white rounded-md uppercase shadow-sm">
                    LIVE
                  </span>
                )}
                <div className="flex gap-3 items-center">
                  <PlayerThumb player={p} />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-900 text-sm truncate">{p.full_name}</p>
                    <p className="text-[10px] text-slate-600 font-mono">
                      #{p.jersey_number ?? "—"} · {p.base_price?.toLocaleString() ?? 0} pts
                    </p>
                    <span className="text-[9px] uppercase font-bold text-slate-400">{p.auction_status || "unsold"}</span>
                  </div>
                </div>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}
