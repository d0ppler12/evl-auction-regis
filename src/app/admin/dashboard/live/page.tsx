"use client";

import { useEffect, useState } from "react";
import { Radio, Copy } from "lucide-react";
import ScoreController from "@/components/live/ScoreController";
import ScorerLinkCard from "@/components/live/ScorerLinkCard";
import { adminFetch } from "@/lib/admin-fetch";
import { useMatchScoring } from "@/lib/use-match-scoring";

export default function LiveMatchController() {
  const [liveMatchId, setLiveMatchId] = useState<string>("");
  const [overlayCopied, setOverlayCopied] = useState(false);
  const { matches, loading, updating, getLatestMatch, updateMatch } = useMatchScoring({
    load: () => adminFetch<any[]>("/api/admin/matches"),
    save: (matchId, updates) =>
      adminFetch(`/api/admin/matches/${matchId}`, {
        method: "PUT",
        body: JSON.stringify(updates),
      }),
    getPollDelay: () => 10_000,
  });

  useEffect(() => {
    const live = matches.find((m) => m.status === "live");
    if (live) setLiveMatchId((current) => current || live.id);
  }, [matches]);

  const activeMatch = matches.find((m) => m.id === liveMatchId);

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
        <>
          <ScoreController
            match={activeMatch}
            getLatestMatch={() => getLatestMatch(activeMatch.id)}
            updating={updating}
            onUpdate={(updates) => updateMatch(activeMatch.id, updates)}
          />
          {activeMatch.status !== "completed" && (
            <ScorerLinkCard key={activeMatch.id} match={activeMatch} />
          )}
        </>
      )}
    </div>
  );
}
