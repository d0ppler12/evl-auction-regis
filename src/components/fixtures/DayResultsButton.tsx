"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { ShareCardModal } from "@/components/ShareCardModal";
import { fetchCached } from "@/lib/client-cache";
import {
  createDayResultsPoster,
  getLatestDayResults,
  type DayMatch,
  type PosterStanding,
} from "@/lib/day-results-poster";
import { formatDate } from "@/lib/format-datetime";
import { getSeasonLabel } from "@/lib/season-label";
import { toFileSlug } from "@/lib/share-card";

/**
 * Vercel can serve a points table that is a couple of minutes old. Naming the results it
 * should include gives each new result its own address, so the poster's table matches its scores.
 */
function loadPublicStandings(matches: DayMatch[]) {
  const results = matches
    .filter((m) => m.status === "completed")
    .map((m) => `${m.id.slice(0, 8)}${m.sets_team_a}${m.sets_team_b}`)
    .sort()
    .join("");
  let hash = 0;
  for (let i = 0; i < results.length; i++) hash = (hash * 31 + results.charCodeAt(i)) >>> 0;
  return fetchCached<PosterStanding[]>(`/api/public/standings?results=${hash.toString(36)}`, {
    persist: false,
  });
}

/** Opens one image with the latest match day's results and the points table. Hidden before the first result. */
export default function DayResultsButton({
  matches,
  loadStandings = loadPublicStandings,
  className = "",
}: {
  matches: DayMatch[];
  loadStandings?: (matches: DayMatch[]) => Promise<PosterStanding[]>;
  className?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const day = getLatestDayResults(matches);
  if (!day) return null;
  const date = formatDate(day.date);

  return (
    // One element, so spacing the page puts between its sections never shifts the open modal.
    <div>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`evl-gold-btn min-h-12 flex items-center justify-center gap-2 rounded-xl ${className}`}
      >
        <Share2 className="w-5 h-5" /> Share day&apos;s results ({date})
      </button>
      {isOpen && (
        <ShareCardModal
          title="Day's results"
          alt={`All results of ${date} and the points table`}
          fileName={`results-${toFileSlug(day.date)}.jpg`}
          createCard={async () => {
            const [standings, seasonLabel] = await Promise.all([
              loadStandings(matches),
              getSeasonLabel(),
            ]);
            return createDayResultsPoster(day, standings, seasonLabel);
          }}
          onClose={() => setIsOpen(false)}
        />
      )}
    </div>
  );
}
