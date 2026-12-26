"use client";

import { useEffect, useRef, useState } from "react";
import { Radio, CheckCircle2, Flag, Undo2, Copy } from "lucide-react";
import { usePolling } from "@/lib/use-polling";
import { adminFetch } from "@/lib/admin-fetch";
import { countSetsWon, swapSetScores, type SetScore } from "@/lib/set-scores";
import {
  addPoint,
  clearSetPoints,
  removePoint,
  swapPointLog,
  type PointLog,
} from "@/lib/point-log";

export default function LiveMatchController() {
  const [matches, setMatches] = useState<any[]>([]);
  const [liveMatchId, setLiveMatchId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [overlayCopied, setOverlayCopied] = useState(false);

  // Edits show at once and are saved in order, so quick taps on +1 are never lost.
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
      const data = await adminFetch<any[]>("/api/admin/matches");
      // A save that started meanwhile makes this answer out of date.
      if (saveQueue.current !== queueAtStart) return;
      if (JSON.stringify(matchesRef.current) !== JSON.stringify(data)) {
        showMatches(data);
        const live = data.find((m) => m.status === "live");
        if (live) setLiveMatchId((current) => current || live.id);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMatches();
  }, []);
  usePolling(loadMatches, 10_000);

  const activeMatch = matches.find((m) => m.id === liveMatchId);
  const setScores: SetScore[] = activeMatch?.set_scores ?? [];
  // Teams change ends every set, so Team B is on the left in even sets.
  const boardFlipped = (activeMatch?.current_set || 1) % 2 === 0;

  const getLatestMatch = () => matchesRef.current.find((m) => m.id === liveMatchId);

  const updateMatch = async (updates: any) => {
    const matchId = liveMatchId;
    if (!matchId) return;

    showMatches(matchesRef.current.map((m) => (m.id === matchId ? { ...m, ...updates } : m)));
    pendingSaves.current += 1;
    setUpdating(true);

    const save = saveQueue.current.then(() =>
      adminFetch(`/api/admin/matches/${matchId}`, {
        method: "PUT",
        body: JSON.stringify(updates),
      })
    );
    saveQueue.current = save.catch(() => {});

    let error: any = null;
    try {
      await save;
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

  const getPointLog = (match: any): PointLog => match.point_log ?? [];
  const getRunningSetIndex = (match: any) => (match.set_scores ?? []).length;

  const updatePoints = (team: "a" | "b", delta: number) => {
    const match = getLatestMatch();
    if (!match) return;
    const field = team === "a" ? "points_team_a" : "points_team_b";
    const points = match[field] || 0;
    if (points + delta < 0) return;
    const change = delta > 0 ? addPoint : removePoint;
    updateMatch({
      [field]: points + delta,
      point_log: change(getPointLog(match), getRunningSetIndex(match), team),
    });
  };

  const getRunningSet = (match: any): SetScore => ({
    a: match.points_team_a || 0,
    b: match.points_team_b || 0,
  });

  /** Changes that move the running set into the finished sets. */
  const finishSet = (match: any) => {
    const sets = [...(match.set_scores ?? []), getRunningSet(match)];
    return { set_scores: sets, ...countSetsWon(sets), points_team_a: 0, points_team_b: 0 };
  };

  const endSet = () => {
    const match = getLatestMatch();
    if (!match) return;
    const { a, b } = getRunningSet(match);
    if (a === b) {
      alert(`The score is ${a}-${b}. One team must be ahead to end the set.`);
      return;
    }
    const setNumber = match.current_set || 1;
    const winner = (a > b ? match.team_a : match.team_b)?.name;
    if (!confirm(`End set ${setNumber}? ${winner} wins it ${Math.max(a, b)}-${Math.min(a, b)}.`)) {
      return;
    }
    const changes = finishSet(match);
    updateMatch({ ...changes, current_set: changes.set_scores.length + 1 });
  };

  const undoLastSet = () => {
    const match = getLatestMatch();
    const sets: SetScore[] = match?.set_scores ?? [];
    const last = sets[sets.length - 1];
    if (!last) return;
    const { a, b } = getRunningSet(match);
    const warning = a || b ? ` The current ${a}-${b} will be lost.` : "";
    if (!confirm(`Reopen set ${sets.length} at ${last.a}-${last.b}?${warning}`)) return;
    const remaining = sets.slice(0, -1);
    updateMatch({
      set_scores: remaining,
      ...countSetsWon(remaining),
      points_team_a: last.a,
      points_team_b: last.b,
      point_log: clearSetPoints(getPointLog(match), sets.length),
      current_set: sets.length,
    });
  };

  const endMatch = () => {
    const match = getLatestMatch();
    if (!match) return;
    const { a, b } = getRunningSet(match);
    if (a !== 0 && a === b) {
      alert(`The current set is level at ${a}-${b}. Finish it or reset it to 0-0 first.`);
      return;
    }
    const changes = a !== b ? finishSet(match) : {};
    const note = a !== b ? ` The current ${a}-${b} will be saved as the last set.` : "";
    if (!confirm(`End this match and mark as completed?${note}`)) return;
    updateMatch({ ...changes, status: "completed" });
  };

  const copyOverlayLink = async () => {
    const link = `${window.location.origin}/live-score-youtube`;
    try {
      await navigator.clipboard.writeText(link);
      setOverlayCopied(true);
      window.setTimeout(() => setOverlayCopied(false), 2000);
    } catch {
      prompt("Copy this link:", link);
    }
  };

  if (loading && !matches.length) {
    return <div className="text-center text-slate-500 p-12 font-semibold">Loading Live Matches...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
          <Radio className="w-8 h-8 text-rose-500 animate-pulse" />
          LIVE CONTROLLER
        </h1>
        <select
          value={liveMatchId}
          onChange={(e) => setLiveMatchId(e.target.value)}
          className="w-full sm:w-auto min-w-0 bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 font-semibold outline-none focus:ring-2 focus:ring-orange-500 shadow-sm"
        >
          <option value="">-- Select Match to Control --</option>
          {matches.map((m) => (
            <option key={m.id} value={m.id}>
              {m.status === "live" ? "🔴 " : ""}
              {m.team_a?.name} vs {m.team_b?.name} ({m.status})
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl px-4 py-3 shadow-sm">
        <p className="text-sm font-semibold text-slate-700">
          YouTube scoreboard: add this link as a web page or browser source in your streaming app.
          It is see-through and appears when a match is live.
        </p>
        <button
          onClick={copyOverlayLink}
          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold rounded-full border border-slate-200 transition-colors flex items-center gap-2"
        >
          <Copy className="w-4 h-4" /> {overlayCopied ? "Copied" : "Copy link"}
        </button>
      </div>

      {!activeMatch ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 shadow-sm">
          Select a match from the dropdown above to start live tracking.
        </div>
      ) : (
        <div>
          {/* Main Controller Board */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-8 relative overflow-hidden shadow-sm">
            {updating && (
              <div className="absolute top-4 right-4 flex items-center gap-2 text-xs font-bold text-orange-600">
                <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></span> Syncing...
              </div>
            )}

            <div className="flex flex-col sm:flex-row justify-between items-center mb-8 gap-4">
              <div className="flex items-center gap-4 bg-amber-50 rounded-full px-6 py-2 border border-amber-200">
                <span className="font-black text-amber-900 tracking-widest text-sm">
                  SET {activeMatch.current_set || 1}
                </span>
              </div>

              <button
                onClick={() => {
                  if (confirm("Swap teams (Toss)? This will swap Team A and Team B in the database.")) {
                    updateMatch({
                      team_a_id: activeMatch.team_b_id || activeMatch.team_b?.id,
                      team_b_id: activeMatch.team_a_id || activeMatch.team_a?.id,
                      points_team_a: activeMatch.points_team_b,
                      points_team_b: activeMatch.points_team_a,
                      sets_team_a: activeMatch.sets_team_b,
                      sets_team_b: activeMatch.sets_team_a,
                      set_scores: swapSetScores(setScores),
                      point_log: swapPointLog(getPointLog(activeMatch)),
                      team_a: activeMatch.team_b,
                      team_b: activeMatch.team_a,
                    });
                  }
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold uppercase tracking-wider rounded-full transition-all border border-slate-200 text-xs flex items-center gap-2"
              >
                Swap Teams (Toss)
              </button>

              {activeMatch.status !== "live" ? (
                <button
                  onClick={() => {
                    if (confirm("Start broadcasting this match as LIVE?")) {
                      updateMatch({ status: "live" });
                    }
                  }}
                  className="px-6 py-2 bg-rose-500 hover:bg-rose-600 text-white font-black uppercase tracking-widest rounded-full shadow-lg shadow-rose-500/25 transition-all animate-pulse flex items-center gap-2"
                >
                  <Radio className="w-4 h-4" /> Go Live
                </button>
              ) : (
                <button
                  onClick={endMatch}
                  className="px-6 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold uppercase tracking-wider rounded-full transition-all flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" /> End Match
                </button>
              )}
            </div>

            {(() => {
              const isEvenSet = boardFlipped;
              const leftKey = isEvenSet ? "b" : "a";
              const rightKey = isEvenSet ? "a" : "b";
              const leftTeam = isEvenSet ? activeMatch.team_b : activeMatch.team_a;
              const rightTeam = isEvenSet ? activeMatch.team_a : activeMatch.team_b;
              const leftSets = isEvenSet ? activeMatch.sets_team_b : activeMatch.sets_team_a;
              const rightSets = isEvenSet ? activeMatch.sets_team_a : activeMatch.sets_team_b;
              const leftPoints = isEvenSet ? activeMatch.points_team_b : activeMatch.points_team_a;
              const rightPoints = isEvenSet ? activeMatch.points_team_a : activeMatch.points_team_b;
              const leftColor = isEvenSet
                ? "border-orange-400 bg-orange-50/40 shadow-md shadow-orange-500/10"
                : "border-amber-400 bg-amber-50/50 shadow-md shadow-amber-500/10";
              const rightColor = isEvenSet
                ? "border-amber-400 bg-amber-50/50 shadow-md shadow-amber-500/10"
                : "border-orange-400 bg-orange-50/40 shadow-md shadow-orange-500/10";
              const leftBtnClass = isEvenSet
                ? "bg-red-600 hover:bg-red-700 shadow-red-600/20"
                : "bg-orange-500 hover:bg-orange-600 shadow-orange-500/20";
              const rightBtnClass = isEvenSet
                ? "bg-orange-500 hover:bg-orange-600 shadow-orange-500/20"
                : "bg-red-600 hover:bg-red-700 shadow-red-600/20";

              return (
                <div className="grid grid-cols-2 gap-3 sm:gap-12">
                  {/* Left Team */}
                  <div className="flex min-w-0 flex-col items-center gap-4 sm:gap-6">
                    <div className="text-center">
                      <div className="min-h-[3.5rem] sm:min-h-0 flex items-center justify-center text-lg leading-tight sm:text-2xl font-black text-slate-900 break-words">{leftTeam?.name}</div>
                      <div className="text-sm font-bold text-slate-600">Sets Won: {leftSets || 0}</div>
                    </div>

                    <div className={`w-full aspect-square max-w-[200px] rounded-3xl border-2 flex items-center justify-center relative ${leftColor}`}>
                      <span className="text-7xl sm:text-8xl font-black text-slate-900 font-mono tabular-nums">{leftPoints || 0}</span>
                    </div>

                    <div className="flex gap-2 sm:gap-4 w-full justify-center">
                      <button
                        onClick={() => updatePoints(leftKey, -1)}
                        className="w-12 sm:w-16 h-16 shrink-0 rounded-2xl bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center justify-center text-2xl font-black transition-colors border border-slate-200"
                      >
                        -1
                      </button>
                      <button
                        onClick={() => updatePoints(leftKey, 1)}
                        className={`flex-1 h-16 rounded-2xl text-white flex items-center justify-center text-3xl font-black shadow-lg transition-all active:scale-95 ${leftBtnClass}`}
                      >
                        +1
                      </button>
                    </div>
                  </div>

                  {/* Right Team */}
                  <div className="flex min-w-0 flex-col items-center gap-4 sm:gap-6">
                    <div className="text-center">
                      <div className="min-h-[3.5rem] sm:min-h-0 flex items-center justify-center text-lg leading-tight sm:text-2xl font-black text-slate-900 break-words">{rightTeam?.name}</div>
                      <div className="text-sm font-bold text-slate-600">Sets Won: {rightSets || 0}</div>
                    </div>

                    <div className={`w-full aspect-square max-w-[200px] rounded-3xl border-2 flex items-center justify-center relative ${rightColor}`}>
                      <span className="text-7xl sm:text-8xl font-black text-slate-900 font-mono tabular-nums">{rightPoints || 0}</span>
                    </div>

                    <div className="flex gap-2 sm:gap-4 w-full justify-center">
                      <button
                        onClick={() => updatePoints(rightKey, -1)}
                        className="w-12 sm:w-16 h-16 shrink-0 rounded-2xl bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center justify-center text-2xl font-black transition-colors border border-slate-200"
                      >
                        -1
                      </button>
                      <button
                        onClick={() => updatePoints(rightKey, 1)}
                        className={`flex-1 h-16 rounded-2xl text-white flex items-center justify-center text-3xl font-black shadow-lg transition-all active:scale-95 ${rightBtnClass}`}
                      >
                        +1
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {setScores.length > 0 && (
              <ol className="mt-8 flex flex-wrap justify-center gap-2">
                {setScores.map((set, index) => (
                  <li
                    key={index}
                    className="px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-center"
                  >
                    <span className="block text-xs font-bold text-slate-600">Set {index + 1}</span>
                    <span className="font-mono font-black tabular-nums text-slate-900">
                      {boardFlipped ? `${set.b}-${set.a}` : `${set.a}-${set.b}`}
                    </span>
                  </li>
                ))}
              </ol>
            )}

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {activeMatch.status === "live" && (
                <button
                  onClick={endSet}
                  className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-full transition-colors flex items-center gap-2"
                >
                  <Flag className="w-4 h-4" /> End Set {activeMatch.current_set || 1}
                </button>
              )}
              {activeMatch.status === "live" && setScores.length > 0 && (
                <button
                  onClick={undoLastSet}
                  className="px-6 py-3 bg-white hover:bg-slate-100 text-slate-800 font-bold rounded-full border border-slate-300 transition-colors flex items-center gap-2"
                >
                  <Undo2 className="w-4 h-4" /> Undo Last Set
                </button>
              )}
              <button
                onClick={() => {
                  if (confirm("Are you sure you want to reset the current set points to 0-0?")) {
                    updateMatch({
                      points_team_a: 0,
                      points_team_b: 0,
                      point_log: clearSetPoints(
                        getPointLog(activeMatch),
                        getRunningSetIndex(activeMatch)
                      ),
                    });
                  }
                }}
                className="px-6 py-3 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-600 text-xs font-bold rounded-full transition-colors border border-slate-200"
              >
                RESET SET POINTS TO 0-0
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
