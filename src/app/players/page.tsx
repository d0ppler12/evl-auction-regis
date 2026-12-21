"use client";

import { useEffect, useState, useMemo } from "react";
import { Search, Trophy } from "lucide-react";
import Navbar from "@/components/navbar";
import { Loader } from "@/components/ui/Loader";
import {
  PlayerPoolCard,
  type PlayerPoolItem,
} from "@/components/players/PlayerPoolCard";
import {
  PlayerDetailModal,
  type PlayerDetail,
} from "@/components/players/PlayerDetailModal";
import { fetchCached, getCachedData } from "@/lib/client-cache";

type RawPlayer = PlayerDetail & {
  team_id?: string | null;
};

type PlayersApiResponse = {
  players?: RawPlayer[];
  teams?: { id: string; name: string }[];
  auctionState?: {
    current_player_id?: string;
    current_bid?: number;
  } | null;
  teamMatchCounts?: Record<string, number>;
};

export default function PlayersPage() {
  const initialCached = getCachedData<PlayersApiResponse>("/api/public/players");
  const initialSettings = getCachedData<{ current_season_label?: string }>(
    "/api/public/settings"
  );

  const [players, setPlayers] = useState<RawPlayer[]>(
    () => initialCached?.players ?? []
  );
  const [teams, setTeams] = useState<{ id: string; name: string }[]>(
    () => initialCached?.teams ?? []
  );
  const [auctionState, setAuctionState] = useState<{
    current_player_id?: string;
    current_bid?: number;
  } | null>(() => initialCached?.auctionState ?? null);
  const [teamMatchCounts, setTeamMatchCounts] = useState<Record<string, number>>(
    () => initialCached?.teamMatchCounts ?? {}
  );
  const [loading, setLoading] = useState(() => !initialCached);
  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState("all");
  const [teamFilter, setTeamFilter] = useState("all");
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerDetail | null>(null);
  const [seasonLabel, setSeasonLabel] = useState(
    () => initialSettings?.current_season_label || "EVL 4.0"
  );

  useEffect(() => {
    let active = true;

    fetchCached<{ current_season_label?: string }>("/api/public/settings", {
      staleTimeMs: 120_000,
    })
      .then((d) => {
        if (active && d?.current_season_label) {
          setSeasonLabel(d.current_season_label);
        }
      })
      .catch(() => {});

    fetchCached<PlayersApiResponse>("/api/public/players", {
      staleTimeMs: 30_000,
    })
      .then((data) => {
        if (!active || !data) return;
        if (data.players) setPlayers(data.players);
        if (data.teams) setTeams(data.teams);
        if (data.auctionState !== undefined) setAuctionState(data.auctionState);
        if (data.teamMatchCounts) setTeamMatchCounts(data.teamMatchCounts);
      })
      .catch((err) => {
        console.error("Failed to fetch players data:", err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const enrichedPlayers: PlayerPoolItem[] = useMemo(() => {
    return players.map((p) => {
      let currentBid: number | null = null;
      if (p.auction_status === "sold" && p.sold_price != null) {
        currentBid = p.sold_price;
      } else if (
        p.auction_status === "in_auction" &&
        auctionState?.current_player_id === p.id &&
        auctionState.current_bid != null
      ) {
        currentBid = auctionState.current_bid;
      }
      const teamId = p.team_id ?? p.teams?.id;
      return {
        ...p,
        currentBid,
        matchesPlayed: teamId ? teamMatchCounts[teamId] || 0 : 0,
      };
    });
  }, [players, auctionState, teamMatchCounts]);

  const filteredPlayers = useMemo(() => {
    return enrichedPlayers.filter((p) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        p.full_name?.toLowerCase().includes(q) ||
        p.teams?.name?.toLowerCase().includes(q) ||
        String(p.jersey_number || "").includes(q);

      let matchesStatus = true;
      if (filter === "sold") matchesStatus = p.auction_status === "sold";
      else if (filter === "unsold") matchesStatus = p.auction_status === "unsold";
      else if (filter === "available")
        matchesStatus = p.auction_status === "unsold" || p.auction_status === "in_auction";

      const matchesTeam =
        teamFilter === "all" || p.team_id === teamFilter || p.teams?.id === teamFilter;

      return matchesSearch && matchesStatus && matchesTeam;
    });
  }, [enrichedPlayers, searchTerm, filter, teamFilter]);

  return (
    <div className="min-h-screen bg-[#FFFBF5] text-slate-900 overflow-x-hidden font-sans selection:bg-amber-300 relative">
      {/* Background Ambient Glows */}
      <div className="fixed top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-amber-300/20 blur-[140px] rounded-full" />
        <div className="absolute top-[20%] right-[-10%] w-[40%] h-[55%] bg-orange-300/20 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] left-[20%] w-[60%] h-[40%] bg-red-200/15 blur-[140px] rounded-full" />
      </div>

      {/* Navbar */}
      <Navbar />

      {/* Main Section */}
      <main className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-20 space-y-12">
        {/* Page Header */}
        <div className="text-center max-w-2xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-50 border border-amber-200 text-orange-700 text-sm font-bold tracking-wider shadow-sm">
            <Trophy className="w-4 h-4 text-amber-500" /> {seasonLabel} REGISTRY
          </div>
          <h1 className="text-4xl md:text-6xl font-black text-slate-900 italic tracking-tighter uppercase leading-none">
            AUCTION <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 pr-1">POOL</span>
          </h1>
          <p className="text-base md:text-lg text-slate-600 leading-relaxed">
            The official player draft registry. Premium roster cards for every
            approved EVL athlete.
          </p>
        </div>

        {/* Filter & Search Panel */}
        <div className="bg-white border border-amber-200/80 shadow-[0_12px_32px_-12px_rgba(234,88,12,0.12)] rounded-3xl p-6 md:p-8 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search players..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-amber-50/40 border border-amber-200 rounded-2xl pl-11 pr-4 py-3.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 text-sm"
            />
          </div>

          <div className="flex flex-col sm:flex-row w-full md:w-auto gap-4">
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="w-full sm:w-auto bg-amber-50/40 border border-amber-200 rounded-2xl px-5 py-3.5 text-slate-900 font-semibold focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 text-sm min-w-[130px]"
            >
              <option value="all">All Status</option>
              <option value="sold">Sold</option>
              <option value="unsold">Unsold</option>
              <option value="available">Available</option>
            </select>
            <select
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
              className="w-full sm:w-auto bg-amber-50/40 border border-amber-200 rounded-2xl px-5 py-3.5 text-slate-900 font-semibold focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 text-sm min-w-[150px]"
            >
              <option value="all">All Teams</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-20 flex justify-center">
            <Loader />
          </div>
        ) : filteredPlayers.length === 0 ? (
          <div className="bg-white border border-amber-200/80 rounded-3xl p-16 sm:p-20 text-center shadow-sm">
            <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center">
              <span className="text-3xl font-black text-orange-600 font-display">
                EVL
              </span>
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">
              No players available in the EVL auction pool.
            </h3>
            <p className="text-slate-600 text-sm max-w-sm mx-auto">
              {players.length === 0
                ? "Approved players will appear here once registrations are confirmed."
                : "Try adjusting your search or filters."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredPlayers.map((player, idx) => (
              <PlayerPoolCard
                key={player.id}
                player={player}
                index={idx}
                onClick={() => setSelectedPlayer(player as PlayerDetail)}
              />
            ))}
          </div>
        )}
      </main>

      <PlayerDetailModal
        player={selectedPlayer}
        onClose={() => setSelectedPlayer(null)}
      />
    </div>
  );
}
