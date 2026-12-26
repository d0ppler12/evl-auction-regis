"use client";

import { useEffect, useState } from "react";
import { Radio, Plus, Minus, Send, CheckCircle2 } from "lucide-react";
import { usePolling } from "@/lib/use-polling";
import { adminFetch } from "@/lib/admin-fetch";

export default function LiveMatchController() {
  const [matches, setMatches] = useState<any[]>([]);
  const [liveMatchId, setLiveMatchId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [feedText, setFeedText] = useState("");
  const [updating, setUpdating] = useState(false);

  const loadMatches = async () => {
    try {
      const data = await adminFetch<any[]>("/api/admin/matches");
      setMatches((prev) => {
        if (JSON.stringify(prev) === JSON.stringify(data)) return prev;
        const live = data.find((m) => m.status === "live");
        if (live && !liveMatchId) {
          setLiveMatchId(live.id);
        }
        return data;
      });
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadMatches();
  }, []);
  usePolling(loadMatches, 10_000);

  const activeMatch = matches.find((m) => m.id === liveMatchId);

  const updateMatch = async (updates: any) => {
    if (!activeMatch) return;
    setUpdating(true);
    try {
      await adminFetch(`/api/admin/matches/${activeMatch.id}`, {
        method: "PUT",
        body: JSON.stringify(updates),
      });
      await loadMatches();
    } catch (e: any) {
      alert(e.message);
    }
    setUpdating(false);
  };

  const updatePoints = (team: "a" | "b", delta: number) => {
    if (!activeMatch) return;
    const currentA = activeMatch.points_team_a || 0;
    const currentB = activeMatch.points_team_b || 0;

    if (team === "a") {
      updateMatch({ points_team_a: Math.max(0, currentA + delta) });
    } else {
      updateMatch({ points_team_b: Math.max(0, currentB + delta) });
    }
  };

  const updateSets = (team: "a" | "b", delta: number) => {
    if (!activeMatch) return;
    const currentA = activeMatch.sets_team_a || 0;
    const currentB = activeMatch.sets_team_b || 0;

    if (team === "a") {
      updateMatch({ sets_team_a: Math.max(0, currentA + delta) });
    } else {
      updateMatch({ sets_team_b: Math.max(0, currentB + delta) });
    }
  };

  const addFeedEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedText.trim() || !activeMatch) return;

    const newEvent = {
      id: Date.now().toString(),
      text: feedText,
      score: `${activeMatch.points_team_a || 0}-${activeMatch.points_team_b || 0}`,
      timestamp: new Date().toISOString(),
    };

    const currentFeed = activeMatch.live_feed || [];
    updateMatch({ live_feed: [newEvent, ...currentFeed] });
    setFeedText("");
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

      {!activeMatch ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 shadow-sm">
          Select a match from the dropdown above to start live tracking.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Controller Board */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-4 sm:p-8 relative overflow-hidden shadow-sm">
            {updating && (
              <div className="absolute top-4 right-4 flex items-center gap-2 text-xs font-bold text-orange-600">
                <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></span> Syncing...
              </div>
            )}

            <div className="flex flex-col sm:flex-row justify-between items-center mb-8 gap-4">
              <div className="flex items-center gap-4 bg-amber-50 rounded-full px-6 py-2 border border-amber-200">
                <button
                  onClick={() =>
                    updateMatch({ current_set: Math.max(1, (activeMatch.current_set || 1) - 1) })
                  }
                  className="text-slate-600 hover:text-slate-900"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-black text-amber-900 tracking-widest text-sm">
                  SET {activeMatch.current_set || 1}
                </span>
                <button
                  onClick={() => updateMatch({ current_set: (activeMatch.current_set || 1) + 1 })}
                  className="text-slate-600 hover:text-slate-900"
                >
                  <Plus className="w-4 h-4" />
                </button>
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
                  onClick={() => {
                    if (confirm("End this match and mark as completed?")) {
                      updateMatch({ status: "completed" });
                    }
                  }}
                  className="px-6 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold uppercase tracking-wider rounded-full transition-all flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" /> End Match
                </button>
              )}
            </div>

            {(() => {
              const currentSet = activeMatch.current_set || 1;
              const isEvenSet = currentSet % 2 === 0;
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
                      <div className="flex gap-2 mt-2 justify-center">
                        <button onClick={() => updateSets(leftKey, -1)} className="p-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700">
                          <Minus className="w-3 h-3" />
                        </button>
                        <button onClick={() => updateSets(leftKey, 1)} className="p-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-emerald-700">
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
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
                      <div className="flex gap-2 mt-2 justify-center">
                        <button onClick={() => updateSets(rightKey, -1)} className="p-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700">
                          <Minus className="w-3 h-3" />
                        </button>
                        <button onClick={() => updateSets(rightKey, 1)} className="p-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-emerald-700">
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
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

            <div className="mt-8 flex justify-center">
              <button
                onClick={() => {
                  if (confirm("Are you sure you want to reset the current set points to 0-0?")) {
                    updateMatch({ points_team_a: 0, points_team_b: 0 });
                  }
                }}
                className="px-6 py-2 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-600 text-xs font-bold rounded-full transition-colors border border-slate-200"
              >
                RESET SET POINTS TO 0-0
              </button>
            </div>
          </div>

          {/* Live Feed Commentary */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col h-[600px] shadow-sm">
            <h2 className="text-xl font-black text-slate-900 mb-4">LIVE FEED UPDATE</h2>

            <form onSubmit={addFeedEvent} className="mb-6 flex gap-2">
              <input
                type="text"
                value={feedText}
                onChange={(e) => setFeedText(e.target.value)}
                placeholder="e.g., Monster block by Aryan!"
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-orange-500 focus:bg-white"
              />
              <button
                type="submit"
                disabled={!feedText.trim() || updating}
                className="bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white p-3 rounded-xl flex items-center justify-center transition-colors"
              >
                <Send className="w-5 h-5" />
              </button>
            </form>

            <div className="flex-1 overflow-y-auto space-y-3 pr-2 custom-scrollbar">
              {!activeMatch.live_feed?.length ? (
                <div className="text-center text-slate-400 mt-10 text-sm">No live feed events yet.</div>
              ) : (
                activeMatch.live_feed.map((event: any) => (
                  <div key={event.id} className="bg-amber-50/50 rounded-xl p-3 border border-amber-100 relative group">
                    <button
                      onClick={() => {
                        const newFeed = activeMatch.live_feed.filter((e: any) => e.id !== event.id);
                        updateMatch({ live_feed: newFeed });
                      }}
                      className="absolute top-2 right-2 text-xs font-bold text-rose-600 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      Delete
                    </button>
                    <div className="text-xs font-mono font-bold text-orange-700 mb-1">Score: {event.score}</div>
                    <div className="text-sm text-slate-800">{event.text}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
