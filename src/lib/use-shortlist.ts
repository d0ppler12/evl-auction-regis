"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchCached, SESSION_URL } from "@/lib/client-cache";

const SHORTLIST_URL = "/api/players/shortlist";

export type ShortlistResponse = {
  /** Null when the signed-in player doesn't own a team. */
  team: { id: string; name: string } | null;
  ownerId: string;
  playerIds: string[];
};

/**
 * The signed-in owner's private shortlist, or null for everyone else. Deliberately not kept
 * in the client cache, so the next person to use this browser can't see it.
 */
export function useShortlist() {
  const [shortlist, setShortlist] = useState<ShortlistResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      // The menu bar already asks this, so visitors who aren't signed in add no request.
      const session = await fetchCached<{ signedIn: boolean }>(SESSION_URL);
      if (!session.signedIn) return;
      const res = await fetch(SHORTLIST_URL, { cache: "no-store" });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data: ShortlistResponse = await res.json();
      if (active && data.team) setShortlist(data);
    })().catch((err) => console.error("Shortlist error:", err));
    return () => {
      active = false;
    };
  }, []);

  const setShortlisted = useCallback(async (playerId: string, shortlisted: boolean) => {
    const apply = (add: boolean) =>
      setShortlist((prev) => {
        if (!prev) return prev;
        const others = prev.playerIds.filter((id) => id !== playerId);
        return { ...prev, playerIds: add ? [...others, playerId] : others };
      });

    setError(null);
    apply(shortlisted);
    try {
      const res = await fetch(SHORTLIST_URL, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId, shortlisted }),
      });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
    } catch (err) {
      console.error("Shortlist save error:", err);
      apply(!shortlisted);
      setError("Couldn't save that change. Please try again.");
    }
  }, []);

  return { shortlist, error, setShortlisted };
}
