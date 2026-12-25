"use client";

import { getAblyClient } from "./ably-client";
import {
  subscribeAuctionSync,
  type AuctionResult,
  type AuctionSyncHandlers,
} from "./auction-realtime";

const LIVE_POLL_MS = 3_000;
// With Ably set up a bigger audience is expected, so go easier on Vercel if it drops.
const LIVE_POLL_WITH_ABLY_MS = 6_000;
const ABLY_BACKUP_POLL_MS = 30_000;
const IDLE_POLL_MS = 15_000;
const MAX_BACKOFF_MS = 60_000;
const RESULT_HOLD_MS = 1_500;
const REQUEST_TIMEOUT_MS = 10_000;

type LiveAuction = {
  auctionState: any;
  currentPlayer: any;
  teams: Array<{ id: string; purse_remaining: number | null }>;
  lastBidPlayer: {
    id: string;
    auction_status: string | null;
    team_id: string | null;
    sold_price: number | null;
  } | null;
  live: boolean;
  realtime: boolean;
};

type WatchAuctionOptions = AuctionSyncHandlers & {
  /** How often to check while bidding is under way. */
  livePollMs?: number;
  /** Keep checking while hidden, for pages captured by streaming software. */
  pollWhenHidden?: boolean;
};

/**
 * How the player on the block ended up between two checks, or null if nothing was decided
 * (or it can't be known). The control room clears the block a second after a sale, so the
 * player has often already left it by the time we look.
 */
function getResult(prev: LiveAuction, next: LiveAuction): AuctionResult | null {
  const player = prev.currentPlayer;
  if (player?.auction_status !== "in_auction") return null;

  const last = next.lastBidPlayer;
  let status: string | null | undefined;
  if (next.currentPlayer?.id === player.id) {
    status = next.currentPlayer.auction_status;
  } else if (last?.id === player.id) {
    status = last?.auction_status;
  } else if (last && last.id === next.currentPlayer?.id) {
    status = null; // the next player already has bids, so this one's result is out of reach
  } else {
    status = "unsold"; // left the block without a single bid
  }
  return status === "sold" || status === "unsold" ? status : null;
}

/** A team only gets points back when a sale is undone, which can be any player's. */
function hasRefund(prev: LiveAuction, next: LiveAuction): boolean {
  const purses = new Map(prev.teams.map((t) => [t.id, t.purse_remaining ?? 0]));
  return next.teams.some((t) => (t.purse_remaining ?? 0) > (purses.get(t.id) ?? Infinity));
}

/**
 * Keeps an auction page up to date without a refresh. Loads everything once through
 * `onFullSync`, then checks a small endpoint: often during bidding, rarely otherwise.
 * While Ably is connected its events do the work, and checks only catch missed ones.
 */
export function watchAuction({
  livePollMs,
  pollWhenHidden = false,
  ...handlers
}: WatchAuctionOptions): () => void {
  const { setTeams, setPlayers, setCurrentPlayer, onFullSync } = handlers;
  // Remember the newest state shown, so a slightly older answer never replaces it.
  let shownAt = 0;
  const setAuctionState: typeof handlers.setAuctionState = (state: any) => {
    shownAt = Math.max(shownAt, Date.parse(state?.updated_at) || 0);
    handlers.setAuctionState(state);
  };

  let stopped = false;
  let checking = false;
  let failures = 0;
  let timer: number | undefined;
  let last: LiveAuction | null = null;
  let knownTeamIds = "";
  let unsubscribeAbly: (() => void) | null = null;
  let ablyConnected = false;
  // Ably events announce results themselves; don't repeat one from an older snapshot.
  let resultsFromAbly = false;
  let missedEvent = false;

  const apply = (next: LiveAuction) => {
    const player = next.currentPlayer;
    const purses = new Map(next.teams.map((t) => [t.id, t.purse_remaining]));
    const changedPlayers = [next.lastBidPlayer, player].filter(Boolean);

    setTeams((prev) =>
      prev.map((t) =>
        purses.has(t.id) ? { ...t, purse_remaining: purses.get(t.id) } : t
      )
    );
    setPlayers((prev) =>
      prev.map((p) => {
        const changed = changedPlayers.find((c) => c.id === p.id);
        return changed ? { ...p, ...changed } : p;
      })
    );
    setCurrentPlayer(player);
    setAuctionState(next.auctionState);
  };

  const check = async () => {
    window.clearTimeout(timer);
    if (stopped || checking) return;
    if (document.hidden && !pollWhenHidden) return; // resumes on visibilitychange

    checking = true;
    try {
      const res = await fetch(`/api/public/auction/live${last?.live ? "?live=1" : ""}`, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const next: LiveAuction = await res.json();
      if (stopped) return;
      failures = 0;
      handlers.onConnectionChange?.(true);

      const updatedAt = Date.parse(next.auctionState?.updated_at) || 0;
      missedEvent = ablyConnected && updatedAt > shownAt;

      if (updatedAt >= shownAt) {
        const teamIds = next.teams.map((t) => t.id).join();
        if (teamIds !== knownTeamIds) {
          if (last) await onFullSync(Date.now());
          knownTeamIds = teamIds;
        } else if (last && hasRefund(last, next)) {
          await onFullSync(updatedAt); // same for every viewer, so they share one read
        }

        if (JSON.stringify(next) !== JSON.stringify(last)) {
          const result = last && !resultsFromAbly ? getResult(last, next) : null;
          if (result) handlers.onResult?.(result);
          if (result && last && next.currentPlayer?.id !== last.currentPlayer.id) {
            // Already off the block: show the outcome briefly before moving on.
            const sold = result === "sold" ? next.lastBidPlayer : null;
            setAuctionState({
              ...last.auctionState,
              is_active: false,
              current_bid: sold?.sold_price ?? last.auctionState.current_bid,
              current_bid_team_id: sold?.team_id ?? null,
            });
            await new Promise((resolve) => setTimeout(resolve, RESULT_HOLD_MS));
            if (stopped) return;
          }
          // An Ably event may have brought something newer while we waited.
          if (updatedAt >= shownAt) apply(next);
          last = next;
        }
        resultsFromAbly = ablyConnected;
      }

      if (next.realtime && !unsubscribeAbly) startAbly();
    } catch (err) {
      failures += 1;
      handlers.onConnectionChange?.(false);
      console.error("Auction update error:", err);
    } finally {
      checking = false;
      if (!stopped) {
        const fallbackMs = last?.realtime ? LIVE_POLL_WITH_ABLY_MS : LIVE_POLL_MS;
        // After a missed event, keep checking often until Ably is delivering again.
        const delay =
          ablyConnected && !missedEvent
            ? ABLY_BACKUP_POLL_MS
            : last?.live
              ? livePollMs ?? fallbackMs
              : IDLE_POLL_MS;
        timer = window.setTimeout(check, Math.min(delay * 2 ** failures, MAX_BACKOFF_MS));
      }
    }
  };

  const startAbly = () => {
    const stopEvents = subscribeAuctionSync({
      ...handlers,
      setAuctionState,
      onConnectionChange: undefined,
    });
    const { connection } = getAblyClient();
    const onChange = (change: { current: string }) => {
      const connected = change.current === "connected";
      if (connected === ablyConnected) return;
      ablyConnected = connected;
      if (connected) resultsFromAbly = true;
      void check(); // catch up on anything missed in between
    };
    connection.on(onChange);
    onChange({ current: connection.state });
    unsubscribeAbly = () => {
      stopEvents();
      connection.off(onChange);
    };
  };

  const onVisibilityChange = () => {
    if (!document.hidden) void check();
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  void (async () => {
    await onFullSync();
    void check();
  })();

  return () => {
    stopped = true;
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    unsubscribeAbly?.();
  };
}
