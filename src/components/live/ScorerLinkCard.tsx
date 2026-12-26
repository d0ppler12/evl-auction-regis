"use client";

import { useEffect, useState } from "react";
import { Copy, Link2, Share2 } from "lucide-react";
import { adminFetch } from "@/lib/admin-fetch";

type LinkState = { token: string | null };

/** Makes, shares and turns off the private link that lets a volunteer score this match. */
export default function ScorerLinkCard({ match }: { match: any }) {
  // Undefined until loaded, and null when the match has no link.
  const [token, setToken] = useState<string | null>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const request = async (method: "GET" | "POST" | "DELETE") => {
    setBusy(true);
    setError("");
    try {
      const data = await adminFetch<LinkState>(`/api/admin/matches/${match.id}/scorer-link`, {
        method,
      });
      setToken(data.token);
    } catch (e) {
      console.error(e);
      setError("The scorer link didn't respond. Please try again.");
    }
    setBusy(false);
  };

  useEffect(() => {
    request("GET");
  }, []);

  const teams = `${match.team_a?.name} vs ${match.team_b?.name}`;
  const getUrl = () => `${window.location.origin}/score/${token}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(getUrl());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      prompt("Copy this link:", getUrl());
    }
  };

  const share = () => {
    const text = `Score ${teams} here: ${getUrl()}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  };

  const turnOff = () => {
    if (confirm("Turn off this link? Whoever has it can no longer score this match.")) {
      request("DELETE");
    }
  };

  const secondaryButton =
    "min-h-11 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold rounded-full border border-slate-200 transition-colors flex items-center gap-2 disabled:opacity-50";

  return (
    <section className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl px-4 py-4 shadow-sm">
      <div className="min-w-0 flex-1 basis-72">
        <h2 className="font-black text-slate-900">Volunteer scorer link</h2>
        <p className="text-sm font-semibold text-slate-600">
          {token
            ? "The link is on. Anyone who has it can score this match until it ends. Let only one person score at a time."
            : "Let a volunteer score only this match from their phone, without your admin login."}
        </p>
        {error && (
          <p role="alert" className="mt-1 text-sm font-bold text-rose-700">
            {error}
          </p>
        )}
      </div>
      {token ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={share}
            className="min-h-11 px-4 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold rounded-full transition-colors flex items-center gap-2"
          >
            <Share2 className="w-4 h-4" /> Send on WhatsApp
          </button>
          <button type="button" onClick={copy} className={secondaryButton}>
            <Copy className="w-4 h-4" /> <span aria-live="polite">{copied ? "Copied" : "Copy link"}</span>
          </button>
          <button type="button" onClick={turnOff} disabled={busy} className={secondaryButton}>
            Turn off
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => request("POST")}
          disabled={busy}
          className={secondaryButton}
        >
          <Link2 className="w-4 h-4" /> Create scorer link
        </button>
      )}
    </section>
  );
}
