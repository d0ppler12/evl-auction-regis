"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";

/** Opens the phone's share menu, or copies the link where there isn't one. */
export default function ShareMatchButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = window.location.origin + window.location.pathname;
    if (navigator.share) {
      // Closing the share menu also ends here, and needs no message.
      await navigator.share({ title, url }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      prompt("Copy this link:", url);
    }
  };

  const Icon = copied ? Check : Link2;
  return (
    <button
      type="button"
      onClick={share}
      className="min-h-11 px-5 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-sm font-bold text-slate-950 transition-all"
    >
      <Icon className="w-4 h-4" /> <span aria-live="polite">{copied ? "Link copied" : "Share match"}</span>
    </button>
  );
}
