"use client";

import { useSyncExternalStore } from "react";

type LiveTeam = { id: string; name: string; logo_url: string | null };

export type LiveNow = {
  match: {
    id: string;
    current_set: number | null;
    points_team_a: number | null;
    points_team_b: number | null;
    sets_team_a: number | null;
    sets_team_b: number | null;
    team_a: LiveTeam;
    team_b: LiveTeam;
  } | null;
  /** Null once nothing has happened in the auction for a while. */
  auction: {
    is_active: boolean | null;
    bid: number | null;
    player_id: string | null;
    player_name: string | null;
    player_status: string | null;
    team_name: string | null;
  } | null;
};

type Snapshot = {
  /** Undefined until the first answer arrives. */
  data: LiveNow | undefined;
  checkedAt: number;
  /** Failed checks since the last good one. */
  failures: number;
};

const REQUEST_TIMEOUT_MS = 10_000;
const MIN_GAP_MS = 5_000;

const EMPTY: Snapshot = { data: undefined, checkedAt: 0, failures: 0 };
let snapshot = EMPTY;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(next: Snapshot) {
  snapshot = next;
  listeners.forEach((notify) => notify());
}

/** Checks for a live match or auction, unless that was just done. Shared by the whole page. */
export function refreshLiveNow(): Promise<void> {
  if (inflight) return inflight;
  if (Date.now() - snapshot.checkedAt < MIN_GAP_MS) return Promise.resolve();

  inflight = fetch("/api/public/live-now", { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
    .then((res) => {
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      return res.json();
    })
    .then((data: LiveNow) => publish({ data, checkedAt: Date.now(), failures: 0 }))
    .catch((err) => {
      console.error("Live update error:", err);
      publish({ ...snapshot, checkedAt: Date.now(), failures: snapshot.failures + 1 });
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** What is live right now. The live bar, which is on every public page, keeps it fresh. */
export function useLiveNow(): Snapshot {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => EMPTY
  );
}
