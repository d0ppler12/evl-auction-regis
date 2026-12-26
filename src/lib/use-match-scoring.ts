"use client";

import { useEffect, useRef, useState } from "react";
import { usePolling } from "@/lib/use-polling";

type Options = {
  load: () => Promise<any[]>;
  save: (matchId: string, updates: any) => Promise<unknown>;
  /** How often to look for changes made elsewhere, from the matches on screen. Null means never. */
  getPollDelay: (matches: any[]) => number | null;
};

/**
 * Matches being scored on this screen. Edits show at once and are saved in order, so quick
 * taps on +1 are never lost.
 */
export function useMatchScoring({ load, save, getPollDelay }: Options) {
  const [matches, setMatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const matchesRef = useRef<any[]>([]);
  const pendingSaves = useRef(0);
  const saveFailed = useRef(false);
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());

  const showMatches = (next: any[]) => {
    matchesRef.current = next;
    setMatches(next);
  };

  const loadMatches = async () => {
    if (pendingSaves.current > 0) return;
    const queueAtStart = saveQueue.current;
    try {
      const data = await load();
      // A save that started meanwhile makes this answer out of date.
      if (saveQueue.current !== queueAtStart) return;
      if (JSON.stringify(matchesRef.current) !== JSON.stringify(data)) showMatches(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMatches();
  }, []);
  usePolling(loadMatches, getPollDelay(matches));

  const getLatestMatch = (matchId: string) => matchesRef.current.find((m) => m.id === matchId);

  const updateMatch = async (matchId: string, updates: any) => {
    showMatches(matchesRef.current.map((m) => (m.id === matchId ? { ...m, ...updates } : m)));
    pendingSaves.current += 1;
    setUpdating(true);

    const saving = saveQueue.current.then(() => save(matchId, updates));
    saveQueue.current = saving.catch(() => {});

    let error: any = null;
    try {
      await saving;
    } catch (e) {
      error = e;
      saveFailed.current = true;
    }
    pendingSaves.current -= 1;
    if (pendingSaves.current === 0) {
      setUpdating(false);
      // The screen already shows what was saved. Reload only to drop an edit that failed.
      if (saveFailed.current) {
        saveFailed.current = false;
        await loadMatches();
      }
    }
    if (error) alert(`Not saved: ${error.message}. Check the score before you continue.`);
  };

  return { matches, loading, updating, getLatestMatch, updateMatch };
}
