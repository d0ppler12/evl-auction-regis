"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { getAblyClient } from "@/lib/ably-client";
import { motion } from "framer-motion";
import type { HeadToHead } from "@/lib/head-to-head";
import {
  HeadToHeadCard,
  MatchResultCard,
  SetResultCard,
  type OverlayMatch,
  type OverlayTeam,
} from "@/components/overlay/MatchCards";

const SET_RESULT_MS = 30_000;
const RETRY_MS = 3_000;
const MAX_TRIES = 10;

// Remembers the last live match, so reloading OBS keeps its result on screen
// but opening OBS on another day does not bring it back.
const LAST_MATCH_KEY = "evl_overlay_last_match";
const LAST_MATCH_MAX_AGE_MS = 3 * 60 * 60 * 1000;

function saveLastMatch(id: string) {
  try {
    localStorage.setItem(LAST_MATCH_KEY, JSON.stringify({ id, seenAt: Date.now() }));
  } catch {
    // Without storage the result only survives until the page reloads.
  }
}

function readLastMatchId(): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_MATCH_KEY) ?? "null");
    return saved && Date.now() - saved.seenAt < LAST_MATCH_MAX_AGE_MS ? saved.id : null;
  } catch {
    return null;
  }
}

/** Loads until `load` returns a value, giving up after a few tries. Returns a cancel function. */
function loadWithRetry<T>(load: () => Promise<T | null>, onLoaded: (value: T) => void) {
  let cancelled = false;
  let timer: number | undefined;
  const attempt = async (triesLeft: number) => {
    const value = await load().catch(() => null);
    if (cancelled) return;
    if (value !== null) onLoaded(value);
    else if (triesLeft > 1) timer = window.setTimeout(() => attempt(triesLeft - 1), RETRY_MS);
  };
  attempt(MAX_TRIES);
  return () => {
    cancelled = true;
    window.clearTimeout(timer);
  };
}

async function fetchJson(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

export default function YouTubeLiveScorePage() {
  const [liveMatch, setLiveMatch] = useState<OverlayMatch | null>(null);
  const [endedMatchId, setEndedMatchId] = useState<string | null>(null);
  const [result, setResult] = useState<OverlayMatch | null>(null);
  const [resultVersion, setResultVersion] = useState(0);
  const [shownSet, setShownSet] = useState<number | null>(null);
  const [headToHead, setHeadToHead] = useState<{ key: string; data: HeadToHead } | null>(null);

  const liveMatchRef = useRef<OverlayMatch | null>(null);
  const lastRequest = useRef(0);
  const lastApplied = useRef(0);

  const hasLiveMatch = Boolean(liveMatch);

  const applyLiveMatch = (live: OverlayMatch | null) => {
    const previous = liveMatchRef.current;
    liveMatchRef.current = live;
    setLiveMatch(live);

    if (!live) {
      setShownSet(null);
      const endedId = previous?.id ?? readLastMatchId();
      if (endedId) setEndedMatchId(endedId);
      return;
    }

    saveLastMatch(live.id);
    setEndedMatchId(null);
    const setCount = live.set_scores?.length ?? 0;
    const previousCount = previous?.id === live.id ? previous.set_scores?.length ?? 0 : setCount;
    if (setCount > previousCount) setShownSet(setCount);
    else if (setCount < previousCount || previous?.id !== live.id) setShownSet(null);
  };

  const fetchLiveMatch = (freshAsOf?: number) => {
    const request = ++lastRequest.current;
    fetchJson(freshAsOf ? `/api/live?t=${freshAsOf}` : "/api/live")
      .then((live: OverlayMatch | null) => {
        // Quick taps can be answered out of order; never go back to an older score.
        if (request < lastApplied.current) return;
        lastApplied.current = request;
        applyLiveMatch(live);
      })
      .catch((err) => console.error("Error fetching live match:", err));
  };

  // Backup for missed realtime events. While idle, use the cached answer so an overlay
  // left open in OBS doesn't keep the database awake.
  useEffect(() => {
    const pollInterval = window.setInterval(
      () => fetchLiveMatch(hasLiveMatch ? Date.now() : undefined),
      hasLiveMatch ? 10_000 : 30_000
    );
    return () => window.clearInterval(pollInterval);
  }, [hasLiveMatch]);

  useEffect(() => {
    fetchLiveMatch();

    const client = getAblyClient();
    const channel = client.channels.get("evl_fixtures_sync");
    let resultTimer: number | undefined;
    const onMatchUpdate = (msg: any) => {
      fetchLiveMatch(msg?.timestamp ?? Date.now());
      // A correction to a finished match: the fixtures cache is cleared just after the event.
      window.clearTimeout(resultTimer);
      resultTimer = window.setTimeout(() => setResultVersion((version) => version + 1), 2_000);
    };
    channel.subscribe("match_updated", onMatchUpdate);

    return () => {
      window.clearTimeout(resultTimer);
      channel.unsubscribe("match_updated", onMatchUpdate);
    };
  }, []);

  useEffect(() => {
    if (shownSet === null) return;
    const timer = window.setTimeout(() => setShownSet(null), SET_RESULT_MS);
    return () => window.clearTimeout(timer);
  }, [shownSet]);

  // The final score comes from the fixtures list, which can lag End Match by a moment.
  useEffect(() => {
    if (!endedMatchId) {
      setResult(null);
      return;
    }
    return loadWithRetry(async () => {
      const fixtures: OverlayMatch[] = await fetchJson(`/api/public/fixtures?t=${Date.now()}`);
      const ended = fixtures.find((match) => match.id === endedMatchId);
      return ended?.status === "completed" ? ended : null;
    }, setResult);
  }, [endedMatchId, resultVersion]);

  // Loaded once for each pair of teams, not on every point.
  const pairKey = liveMatch ? `a=${liveMatch.team_a.id}&b=${liveMatch.team_b.id}` : null;
  useEffect(() => {
    if (!pairKey) return;
    return loadWithRetry<HeadToHead>(
      () => fetchJson(`/api/public/head-to-head?${pairKey}`),
      (data) => setHeadToHead({ key: pairKey, data })
    );
  }, [pairKey]);

  if (!liveMatch) {
    // Fully transparent unless a match has just finished
    if (!result) return null;
    return (
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <MatchResultCard match={result} />
        </motion.div>
      </div>
    );
  }

  const currentSet = liveMatch.current_set || 1;
  const isEvenSet = currentSet % 2 === 0;
  
  const leftTeam = isEvenSet ? liveMatch.team_b : liveMatch.team_a;
  const rightTeam = isEvenSet ? liveMatch.team_a : liveMatch.team_b;
  
  const leftSets = isEvenSet ? liveMatch.sets_team_b : liveMatch.sets_team_a;
  const rightSets = isEvenSet ? liveMatch.sets_team_a : liveMatch.sets_team_b;
  
  const leftPoints = isEvenSet ? liveMatch.points_team_b : liveMatch.points_team_a;
  const rightPoints = isEvenSet ? liveMatch.points_team_a : liveMatch.points_team_b;

  const leftKey = isEvenSet ? 'b' : 'a';
  const rightKey = isEvenSet ? 'a' : 'b';
  const finishedSets = liveMatch.set_scores ?? [];

  const noPointsYet = !liveMatch.points_team_a && !liveMatch.points_team_b;
  const matchNotStarted =
    noPointsYet && !liveMatch.sets_team_a && !liveMatch.sets_team_b && currentSet === 1;
  const pairHistory = headToHead?.key === pairKey ? headToHead.data : null;
  const showSetResult = noPointsYet && shownSet !== null;

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden">
      
      {matchNotStarted && pairHistory && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <HeadToHeadCard match={liveMatch} headToHead={pairHistory} />
        </motion.div>
      )}

      {showSetResult && (
        <motion.div key={shownSet} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <SetResultCard
            match={liveMatch}
            setNumber={shownSet}
            leftSide={leftKey}
            headToHead={pairHistory}
          />
        </motion.div>
      )}

      {/* FINISHED SETS, in the same left/right order as the teams below */}
      {finishedSets.length > 0 && !showSetResult && (
        <div className="absolute bottom-[8rem] inset-x-0 flex justify-center">
          <div className="flex rounded-xl border border-amber-200 bg-white px-2 shadow-xl">
            {finishedSets.map((set, index) => (
              <div key={index} className="flex items-baseline gap-2 px-3 py-1">
                <span className="text-[0.75rem] font-bold tracking-widest text-orange-700">
                  SET {index + 1}
                </span>
                <span className="text-lg font-bold tabular-nums text-slate-900">
                  {set[leftKey]}-{set[rightKey]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* BOTTOM SCOREBOARD */}
      <div className="absolute bottom-8 inset-x-0 flex justify-center">
        <div className="relative flex h-[4.5rem] w-[72.5rem] rounded-2xl border border-amber-200 bg-white shadow-2xl">
          <ScoreboardSide team={leftTeam} sets={leftSets} points={leftPoints} side="left" />

          <div className="relative w-[7rem] shrink-0 text-center">
            <Image
              src="/evl-logo.png"
              alt="EVL"
              width={64}
              height={64}
              className="absolute -top-6 left-1/2 h-[4.25rem] w-[4.25rem] -translate-x-1/2 object-contain drop-shadow-lg"
            />
            <div className="absolute bottom-1 inset-x-0 text-[0.95rem] font-bold italic text-slate-900">
              SET {currentSet}
            </div>
          </div>

          <ScoreboardSide team={rightTeam} sets={rightSets} points={rightPoints} side="right" />
        </div>
      </div>
    </div>
  );
}

/** One team's half of the scoreboard. The right half mirrors the left. */
function ScoreboardSide({
  team,
  sets,
  points,
  side,
}: {
  team: OverlayTeam;
  sets: number;
  points: number;
  side: "left" | "right";
}) {
  const isLeft = side === "left";
  return (
    <div className={`flex min-w-0 flex-1 ${isLeft ? "" : "flex-row-reverse"}`}>
      <div
        className={`relative w-[6rem] shrink-0 overflow-hidden border-b-[0.3rem] bg-white ${
          isLeft ? "rounded-l-2xl" : "rounded-r-2xl"
        }`}
        style={{ borderBottomColor: team.color_theme || "#475569" }}
      >
        {team.logo_url ? (
          <Image src={team.logo_url} alt="" fill className="object-contain p-1" />
        ) : (
          <span className="flex h-full items-center justify-center text-2xl font-bold text-slate-900">
            {team.name.charAt(0)}
          </span>
        )}
      </div>

      <div className={`flex min-w-0 flex-1 items-center px-4 ${isLeft ? "" : "justify-end"}`}>
        <span className="truncate text-[1.6rem] font-bold uppercase text-slate-900">{team.name}</span>
      </div>

      <div className="flex w-[4.5rem] shrink-0 flex-col items-center justify-center bg-slate-900">
        <span className="text-[0.75rem] font-bold leading-none tracking-widest text-amber-400">SETS</span>
        <span className="mt-1 text-[1.75rem] font-bold leading-none text-white">{sets}</span>
      </div>

      <div className="flex w-[6rem] shrink-0 items-center justify-center bg-gradient-to-r from-amber-400 to-orange-500">
        <motion.span
          key={`${team.id}-${points}`}
          initial={{ scale: 1.5 }}
          animate={{ scale: 1 }}
          className="text-[3.25rem] font-bold leading-none tabular-nums text-slate-950"
        >
          {points}
        </motion.span>
      </div>
    </div>
  );
}
