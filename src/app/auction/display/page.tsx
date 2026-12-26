"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { watchAuction } from "@/lib/auction-live";
import { DEFAULT_SQUAD_SIZE, getTeamLimits } from "@/lib/max-bid";
import type { AuctionResult } from "@/lib/auction-realtime";
import { BiddingStage, SoldStage, UnsoldStage } from "@/components/auction/display/PlayerStage";
import {
  TeamPointsBoard,
  TeamPointsPanel,
  type DisplayTeam,
} from "@/components/auction/display/TeamPoints";

const RESULT_MS: Record<AuctionResult, number> = { sold: 8_000, unsold: 4_000 };

export default function AuctionDisplayPage() {
  const [auctionState, setAuctionState] = useState<any>(null);
  const [currentPlayer, setCurrentPlayer] = useState<any>(null);
  const [teams, setTeams] = useState<any[]>([]);
  const [allPlayers, setAllPlayers] = useState<any[]>([]);
  const [squadSize, setSquadSize] = useState(DEFAULT_SQUAD_SIZE);
  const [result, setResult] = useState<{ type: AuctionResult; player: any } | null>(null);
  const [connected, setConnected] = useState(true);

  // The player last seen on the block, for results that arrive once it is already clear.
  const lastPlayerRef = useRef<any>(null);
  useEffect(() => {
    if (currentPlayer) lastPlayerRef.current = currentPlayer;
  }, [currentPlayer]);

  useEffect(() => {
    async function loadAll(eventTimestamp?: number) {
      try {
        const res = await fetch(
          eventTimestamp ? `/api/public/auction?t=${eventTimestamp}` : "/api/public/auction"
        );
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        const data = await res.json();
        const players = data.players || [];
        setTeams(data.teams || []);
        setAllPlayers(players);
        setSquadSize(data.squadSize);
        setAuctionState(data.auctionState);
        setCurrentPlayer(
          players.find((p: any) => p.id === data.auctionState?.current_player_id) ?? null
        );
      } catch (err) {
        console.error("Auction display load error:", err);
      }
    }

    return watchAuction({
      setAuctionState,
      setTeams,
      setPlayers: setAllPlayers,
      setCurrentPlayer,
      onFullSync: loadAll,
      onResult: (type) => {
        if (lastPlayerRef.current) setResult({ type, player: lastPlayerRef.current });
      },
      onConnectionChange: setConnected,
      livePollMs: 2_000,
      pollWhenHidden: true,
    });
  }, []);

  useEffect(() => {
    if (!result) return;
    const timeout = setTimeout(() => setResult(null), RESULT_MS[result.type]);
    return () => clearTimeout(timeout);
  }, [result]);

  const isBidding = Boolean(auctionState?.is_active && currentPlayer);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== "f") return;
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  const bid = auctionState?.current_bid ?? 0;
  const leadingTeamId: string | null = auctionState?.current_bid_team_id ?? null;
  // Once the sale is saved, the team's points already have the price taken off.
  const isBidPending = currentPlayer?.auction_status === "in_auction";

  const teamLimits = useMemo(
    () => getTeamLimits(teams, allPlayers, squadSize),
    [teams, allPlayers, squadSize]
  );
  const displayTeams = useMemo<DisplayTeam[]>(
    () =>
      teams.map((t) => ({
        id: t.id,
        name: t.name,
        logo_url: t.logo_url,
        color_theme: t.color_theme,
        pointsLeft: (t.purse_remaining ?? 0) - (isBidPending && t.id === leadingTeamId ? bid : 0),
        playerCount: teamLimits.get(t.id)?.playerCount ?? 0,
        maxBid: teamLimits.get(t.id)?.maxBid ?? null,
      })),
    [teams, teamLimits, isBidPending, leadingTeamId, bid]
  );
  const findTeam = (id: string | null) => displayTeams.find((t) => t.id === id) ?? null;

  // A result gives way as soon as the next player comes up.
  const shownResult =
    result && (!currentPlayer || currentPlayer.id === result.player.id) ? result : null;
  const isOnBlock =
    currentPlayer && !["sold", "unsold"].includes(currentPlayer.auction_status);

  let stage: React.ReactNode = null;
  let highlightedId: string | null = null;
  if (shownResult?.type === "sold") {
    // The saved sale can land a moment after the result, so fall back to the winning bid.
    const saved = allPlayers.find((p) => p.id === shownResult.player.id && p.auction_status === "sold");
    highlightedId = saved?.team_id ?? leadingTeamId;
    stage = (
      <SoldStage
        key={`sold-${shownResult.player.id}`}
        player={shownResult.player}
        price={saved?.sold_price ?? bid}
        team={findTeam(highlightedId)}
      />
    );
  } else if (shownResult) {
    stage = <UnsoldStage key={`unsold-${shownResult.player.id}`} player={shownResult.player} />;
  } else if (isOnBlock) {
    highlightedId = leadingTeamId;
    stage = (
      <BiddingStage
        key={currentPlayer.id}
        player={currentPlayer}
        bid={bid}
        leadingTeam={findTeam(leadingTeamId)}
      />
    );
  }

  const soldCount = allPlayers.filter((p) => p.auction_status === "sold").length;

  return (
    <main className="flex h-screen items-center justify-center overflow-hidden text-slate-900">
      <div className="flex h-[45rem] w-[80rem] flex-col gap-4 p-6">
        <header className="flex h-[4rem] shrink-0 items-center justify-between">
          <div className="flex items-center gap-4">
            <img src="/evl-logo.png" alt="" className="h-[4rem] w-[4rem] object-contain" />
            <span className="text-[2.6rem] font-bold uppercase italic leading-none">EVL Auction</span>
          </div>
          <div className="flex items-center gap-5 text-[1.5rem] font-bold">
            {!connected && <span className="text-red-700">Reconnecting…</span>}
            {teams.length > 0 && (
              <span>
                {soldCount} of {allPlayers.length} players sold
              </span>
            )}
            {isBidding && (
              <span className="rounded-xl bg-red-600 px-4 py-1 uppercase tracking-wider text-white">Live</span>
            )}
            {isOnBlock && !isBidding && !shownResult && (
              <span className="rounded-xl bg-slate-900 px-4 py-1 uppercase tracking-wider text-white">Paused</span>
            )}
          </div>
        </header>

        <div className="min-h-0 flex-1">
          {teams.length === 0 ? (
            <div className="flex h-full items-center justify-center text-[2.5rem] font-bold uppercase italic">
              Loading the auction…
            </div>
          ) : stage ? (
            <div className="grid h-full grid-cols-[minmax(0,1fr)_27rem] gap-4">
              {stage}
              <TeamPointsPanel teams={displayTeams} squadSize={squadSize} highlightedId={highlightedId} />
            </div>
          ) : (
            <TeamPointsBoard teams={displayTeams} squadSize={squadSize} />
          )}
        </div>
      </div>
    </main>
  );
}
