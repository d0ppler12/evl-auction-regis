"use client";

import { useState, type ReactNode } from "react";
import ScoreController from "@/components/live/ScoreController";
import { adminFetch } from "@/lib/admin-fetch";
import { formatSetScores } from "@/lib/set-scores";
import { useMatchScoring } from "@/lib/use-match-scoring";

/** What a volunteer sees on their scorer link: the scoring board for one match and nothing else. */
export default function ScorerView({ token }: { token: string }) {
  const [linkOff, setLinkOff] = useState(false);
  const url = `/api/score/${token}`;

  const { matches, loading, updating, getLatestMatch, updateMatch } = useMatchScoring({
    load: async () => {
      const res = await fetch(url, { cache: "no-store" });
      setLinkOff(res.status === 404);
      if (res.status === 404) return [];
      if (!res.ok) throw new Error("Failed to load the match");
      return [await res.json()];
    },
    save: (_matchId, updates) => adminFetch(url, { method: "PUT", body: JSON.stringify(updates) }),
    getPollDelay: ([current]) => {
      if (current?.status === "live") return 10_000;
      return current?.status === "completed" || linkOff ? null : 60_000;
    },
  });
  const match = matches[0];

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-3 py-4 sm:p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <header className="mb-4 flex items-center gap-3">
        <img src="/evl-logo.png" alt="" className="h-10 w-10 object-contain" />
        <h1 className="text-xl font-black tracking-tight">EVL match scorer</h1>
      </header>

      {linkOff ? (
        <Message title="This link is not working">
          It may have been turned off. Ask the organiser for a new one.
        </Message>
      ) : !match ? (
        loading ? (
          <Message title="Loading the match..." />
        ) : (
          <Message title="The match didn't load">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-3 min-h-11 rounded-full bg-slate-800 px-6 font-bold text-white hover:bg-slate-900"
            >
              Try again
            </button>
          </Message>
        )
      ) : match.status === "completed" ? (
        <Message title="Match finished">
          <span className="block text-lg font-black text-slate-900">
            {match.team_a?.name} {match.sets_team_a ?? 0} - {match.sets_team_b ?? 0}{" "}
            {match.team_b?.name}
          </span>
          <span className="block">{formatSetScores(match.set_scores)}</span>
          <span className="mt-3 block">
            Thank you for scoring! If something is wrong, ask the organiser to reopen the match.
          </span>
        </Message>
      ) : (
        <ScoreController
          match={match}
          getLatestMatch={() => getLatestMatch(match.id)}
          updating={updating}
          onUpdate={(updates) => updateMatch(match.id, updates)}
        />
      )}
    </main>
  );
}

function Message({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <h2 className="text-xl font-black text-slate-900">{title}</h2>
      {children && <div className="mt-2 font-semibold text-slate-600">{children}</div>}
    </section>
  );
}
