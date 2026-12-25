"use client";

import type { Dispatch, SetStateAction } from "react";
import { getAblyClient } from "./ably-client";

export type AuctionResult = "sold" | "unsold";

export interface AuctionSyncHandlers {
  setAuctionState: Dispatch<SetStateAction<any>>;
  setTeams: Dispatch<SetStateAction<any[]>>;
  setPlayers: Dispatch<SetStateAction<any[]>>;
  setCurrentPlayer: Dispatch<SetStateAction<any>>;
  /** Receives the event timestamp, shared by every client reacting to the same event. */
  onFullSync: (eventTimestamp?: number) => void | Promise<void>;
  onConnectionChange?: (connected: boolean) => void;
  /** The player on the block was just sold or went unsold (not merely paused). */
  onResult?: (result: AuctionResult) => void;
}

function mergePlayerFields(prev: any, next: any) {
  const updated = { ...prev, ...next };
  const preserveIfNull = [
    "photo_url",
    "volleyball_experience",
    "previous_tournament_experience",
  ];
  for (const field of preserveIfNull) {
    if (prev?.[field] && (next?.[field] === null || next?.[field] === undefined)) {
      updated[field] = prev[field];
    }
  }
  return updated;
}

/**
 * Subscribes a page or OBS overlay to the shared `evl_auction_sync` Ably channel
 * and applies compact delta updates (keeping Ably payloads well under 64KB) or full-sync refreshes.
 */
export function subscribeAuctionSync({
  setAuctionState,
  setTeams,
  setPlayers,
  setCurrentPlayer,
  onFullSync,
  onConnectionChange,
  onResult,
}: AuctionSyncHandlers): () => void {
  const client = getAblyClient();
  const channel = client.channels.get("evl_auction_sync");

  const handleAuctionUpdated = (msg: any) => {
    const data = msg?.data || {};
    const ns = data.auctionState;
    const up = data.updatedPlayer;
    const ut = data.updatedTeam;

    if (ut) {
      setTeams((prev) => prev.map((t) => (t.id === ut.id ? { ...t, ...ut } : t)));
    }

    if (up || ns?.current_player_id) {
      let resolvedCurrent: any = undefined;
      let shouldFullSync = false;

      setPlayers((prev) => {
        const nextList = prev.map((p) => {
          // If a player is live now, demote any previous non-sold 'in_auction' player to 'unsold'
          if (
            ns?.current_player_id &&
            p.id !== ns.current_player_id &&
            p.auction_status === "in_auction" &&
            (!up || up.id !== p.id)
          ) {
            return { ...p, auction_status: "unsold" };
          }
          if (up && p.id === up.id) {
            return mergePlayerFields(p, up);
          }
          return p;
        });

        if (ns?.current_player_id) {
          const found = nextList.find((p) => p.id === ns.current_player_id);
          if (found) {
            resolvedCurrent =
              up && up.id === found.id ? mergePlayerFields(found, up) : found;
          } else {
            shouldFullSync = true;
          }
        } else if (ns) {
          resolvedCurrent = null;
        }

        return nextList;
      });

      queueMicrotask(() => {
        // React may not have run the updater above yet, so a new player on the block
        // also comes with the event itself.
        const current = resolvedCurrent ?? data.currentPlayer ?? resolvedCurrent;
        if (current !== undefined) {
          setCurrentPlayer(current);
        } else if (up) {
          setCurrentPlayer((prevCP: any) =>
            prevCP && prevCP.id === up.id ? mergePlayerFields(prevCP, up) : prevCP
          );
        }
        if (shouldFullSync) {
          onFullSync(msg?.timestamp ?? Date.now());
        }
      });
    } else if (ns) {
      setCurrentPlayer(null);
    }

    if (ns) {
      setAuctionState(ns);
      if (!ns.is_active && (up?.auction_status === "sold" || up?.auction_status === "unsold")) {
        onResult?.(up.auction_status);
      }
    }
  };

  const handleTeamUpdated = (msg: any) => {
    const team = msg?.data?.team;
    if (!team) return;
    setTeams((prev) => prev.map((t) => (t.id === team.id ? { ...t, ...team } : t)));
  };

  const handlePlayerUpdated = (msg: any) => {
    const player = msg?.data?.player;
    if (!player) return;
    setPlayers((prev) =>
      prev.map((p) => (p.id === player.id ? mergePlayerFields(p, player) : p))
    );
    setCurrentPlayer((prev: any) =>
      prev && prev.id === player.id ? mergePlayerFields(prev, player) : prev
    );
  };

  const handleFullSync = (msg: any) => {
    onFullSync(msg?.timestamp ?? Date.now());
  };

  channel.subscribe("auction_updated", handleAuctionUpdated);
  channel.subscribe("team_updated", handleTeamUpdated);
  channel.subscribe("player_updated", handlePlayerUpdated);
  channel.subscribe("full_sync", handleFullSync);

  let handleConnChange: ((stateChange: any) => void) | null = null;
  if (onConnectionChange) {
    onConnectionChange(client.connection.state === "connected");
    handleConnChange = (stateChange: any) => {
      onConnectionChange(stateChange.current === "connected");
    };
    client.connection.on(handleConnChange);
  }

  return () => {
    channel.unsubscribe("auction_updated", handleAuctionUpdated);
    channel.unsubscribe("team_updated", handleTeamUpdated);
    channel.unsubscribe("player_updated", handlePlayerUpdated);
    channel.unsubscribe("full_sync", handleFullSync);
    if (handleConnChange) {
      client.connection.off(handleConnChange);
    }
  };
}
