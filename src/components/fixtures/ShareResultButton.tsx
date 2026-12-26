"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { ShareCardModal } from "@/components/ShareCardModal";
import { createMatchResultCard, getMatchResult, type ResultMatch } from "@/lib/match-result-card";
import { getSeasonLabel } from "@/lib/season-label";
import { toFileSlug } from "@/lib/share-card";

/** Opens an image of a completed match's result, ready to share. Hidden when nobody won. */
export default function ShareResultButton({
  match,
  seasonLabel,
  className = "",
}: {
  match: ResultMatch;
  /** The current season when left out. */
  seasonLabel?: string;
  className?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const result = getMatchResult(match);
  if (!result) return null;

  const { teamA, teamB, winner, setsA, setsB } = result;
  const score = `${Math.max(setsA, setsB)}-${Math.min(setsA, setsB)}`;
  const loser = winner === teamA ? teamB : teamA;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={`Share result: ${teamA.name} vs ${teamB.name}`}
        className={`min-h-11 flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-sm font-bold text-orange-700 transition-colors ${className}`}
      >
        <Share2 className="w-4 h-4" /> Share result
      </button>
      {isOpen && (
        <ShareCardModal
          title="Match result"
          alt={`${winner.name} beat ${loser.name} ${score}`}
          fileName={`result-${toFileSlug(`${teamA.name} vs ${teamB.name}`) || "match"}.jpg`}
          createCard={async () =>
            createMatchResultCard(match, result, seasonLabel ?? (await getSeasonLabel()))
          }
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
}
