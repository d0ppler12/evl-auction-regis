"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BiddingBar,
  LastSeasonStrip,
  PointsLeftBoard,
  SoldCard,
  StatusTag,
  UnsoldCard,
  type OverlayPlayer,
  type OverlayTeam,
} from "@/components/overlay/AuctionCards";
import { watchAuction } from "@/lib/auction-live";
import type { AuctionResult } from "@/lib/auction-realtime";
import { DEFAULT_SQUAD_SIZE, getTeamLimits } from "@/lib/max-bid";
import type { LastSeasonRecords } from "@/lib/last-season-records";

const RECORDS_RETRY_MS = 15_000;
const RECORDS_MAX_TRIES = 5;

const RESULT_MS: Record<AuctionResult, number> = { sold: 8_000, unsold: 4_000 };

type AuctionState = {
  is_active: boolean | null;
  current_bid: number | null;
  current_bid_team_id: string | null;
};

type ShownResult = {
  type: AuctionResult;
  player: OverlayPlayer;
  /** The control room has cleared the player, so seeing them again means a new round. */
  offBlock: boolean;
};

export default function YouTubeAuctionOverlay() {
  const [auctionState, setAuctionState] = useState<AuctionState | null>(null);
  const [currentPlayer, setCurrentPlayer] = useState<OverlayPlayer | null>(null);
  const [teams, setTeams] = useState<OverlayTeam[]>([]);
  const [players, setPlayers] = useState<OverlayPlayer[]>([]);
  const [squadSize, setSquadSize] = useState(DEFAULT_SQUAD_SIZE);
  const [result, setResult] = useState<ShownResult | null>(null);

  const [records, setRecords] = useState<LastSeasonRecords | null>(null);

  const currentPlayerRef = useRef<OverlayPlayer | null>(null);
  currentPlayerRef.current = currentPlayer;

  useEffect(() => {
    let resultTimer: number | undefined;

    const loadAll = async (eventTimestamp?: number) => {
      try {
        const res = await fetch(
          eventTimestamp ? `/api/public/auction?t=${eventTimestamp}` : "/api/public/auction"
        );
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        const data = await res.json();
        const loadedPlayers: OverlayPlayer[] = data.players ?? [];

        setTeams(data.teams ?? []);
        setPlayers(loadedPlayers);
        setSquadSize(data.squadSize);
        if (data.auctionState) {
          setAuctionState(data.auctionState);
          setCurrentPlayer(
            loadedPlayers.find((p) => p.id === data.auctionState.current_player_id) ?? null
          );
        }
        // The sale on screen was undone.
        setResult((shown) => {
          const latest = loadedPlayers.find((p) => p.id === shown?.player.id);
          return shown?.type === "sold" && latest?.auction_status !== "sold" ? null : shown;
        });
      } catch (err) {
        console.error("Auction overlay load error:", err);
      }
    };

    const stopWatching = watchAuction({
      setAuctionState,
      setTeams,
      setPlayers,
      setCurrentPlayer,
      onFullSync: loadAll,
      onResult: (type) => {
        const player = currentPlayerRef.current;
        if (!player) return;
        setResult({ type, player, offBlock: false });
        window.clearTimeout(resultTimer);
        resultTimer = window.setTimeout(() => setResult(null), RESULT_MS[type]);
      },
      livePollMs: 2_000,
      pollWhenHidden: true,
    });

    return () => {
      stopWatching();
      window.clearTimeout(resultTimer);
    };
  }, []);

  // Last season never changes during an auction, so load every player's record once.
  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    const load = async (triesLeft: number) => {
      try {
        const res = await fetch("/api/public/last-season-records");
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        const data = await res.json();
        if (!cancelled) setRecords(data);
      } catch (err) {
        console.error("Last season records error:", err);
        if (!cancelled && triesLeft > 1) {
          timer = window.setTimeout(() => load(triesLeft - 1), RECORDS_RETRY_MS);
        }
      }
    };
    void load(RECORDS_MAX_TRIES);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!currentPlayer) setResult((shown) => shown && { ...shown, offBlock: true });
  }, [currentPlayer]);

  const teamLimits = useMemo(
    () => getTeamLimits(teams, players, squadSize),
    [teams, players, squadSize]
  );

  if (!auctionState || teams.length === 0) return null;

  const biddingPlayer = currentPlayer?.auction_status === "in_auction" ? currentPlayer : null;
  const nextRoundStarted =
    biddingPlayer && result && (biddingPlayer.id !== result.player.id || result.offBlock);
  const shownResult = nextRoundStarted ? null : result;

  let cardKey = "points-left";
  let card: ReactNode = (
    <PointsLeftBoard teams={teams} teamLimits={teamLimits} squadSize={squadSize} />
  );

  if (shownResult?.type === "unsold") {
    cardKey = `unsold-${shownResult.player.id}`;
    card = <UnsoldCard player={shownResult.player} />;
  } else if (shownResult) {
    const latest = players.find((p) => p.id === shownResult.player.id);
    // The result can arrive a moment before the player and team totals do.
    const totalsUpdated = latest?.auction_status === "sold";
    const teamId = totalsUpdated ? latest.team_id : auctionState.current_bid_team_id;
    const price = (totalsUpdated ? latest.sold_price : auctionState.current_bid) ?? 0;
    const team = teams.find((t) => t.id === teamId);
    if (team) {
      const pending = totalsUpdated ? 0 : 1;
      cardKey = `sold-${shownResult.player.id}`;
      card = (
        <SoldCard
          player={shownResult.player}
          price={price}
          team={team}
          playerCount={(teamLimits.get(team.id)?.playerCount ?? 0) + pending}
          pointsLeft={(team.purse_remaining ?? 0) - pending * price}
        />
      );
    }
  } else if (biddingPlayer) {
    cardKey = `bidding-${biddingPlayer.id}`;
    const leadingTeam = teams.find((t) => t.id === auctionState.current_bid_team_id) ?? null;
    card = (
      <>
        {records && <LastSeasonStrip playerId={biddingPlayer.id} records={records} />}
        <BiddingBar
          player={biddingPlayer}
          bid={auctionState.current_bid ?? 0}
          team={leadingTeam}
          maxBid={(leadingTeam && teamLimits.get(leadingTeam.id)?.maxBid) ?? null}
        />
      </>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden font-sans">
      <style>{`
        @keyframes overlay-pop { from { transform: scale(1.25); } to { transform: scale(1); } }
        .overlay-pop { animation: overlay-pop 0.3s ease-out; }
      `}</style>
      <StatusTag paused={Boolean(biddingPlayer) && !shownResult && !auctionState.is_active} />
      <AnimatePresence mode="wait">
        <motion.div
          key={cardKey}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 30 }}
          transition={{ duration: 0.25 }}
          className="absolute inset-0"
        >
          {card}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
