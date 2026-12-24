"use client";

import { useEffect, useRef } from "react";

type PollableMatch = { status?: string | null; match_date?: string | null };

const MATCH_DAY_WINDOW_MS = 36 * 60 * 60 * 1000;

/**
 * How often a page showing scores should refresh: quickly during a live match,
 * slowly around a scheduled match, and not at all otherwise.
 */
export function getScorePollDelay(matches: PollableMatch[], isLive: boolean): number | null {
  if (isLive) return 10_000;
  const now = Date.now();
  const matchIsNear = matches.some((m) => {
    if (m.status !== "scheduled" || !m.match_date) return false;
    const noon = new Date(`${m.match_date}T12:00:00`).getTime();
    return Math.abs(noon - now) <= MATCH_DAY_WINDOW_MS;
  });
  return matchIsNear ? 60_000 : null;
}

/**
 * Calls `onPoll` every `delayMs` while the tab is visible (never when null),
 * and once whenever the visitor returns to the tab.
 */
export function usePolling(onPoll: () => void, delayMs: number | null) {
  const onPollRef = useRef(onPoll);
  useEffect(() => {
    onPollRef.current = onPoll;
  });

  useEffect(() => {
    const interval =
      delayMs === null
        ? undefined
        : window.setInterval(() => {
            if (!document.hidden) onPollRef.current();
          }, delayMs);

    const onVisibilityChange = () => {
      if (!document.hidden) onPollRef.current();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [delayMs]);
}
