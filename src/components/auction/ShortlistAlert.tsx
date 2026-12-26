"use client";

import { Star } from "lucide-react";
import { useShortlist } from "@/lib/use-shortlist";

/** Tells a signed-in owner that the player up for bidding is on their shortlist. */
export default function ShortlistAlert({ playerId }: { playerId: string | null }) {
  const { shortlist } = useShortlist();
  if (!playerId || !shortlist?.playerIds.includes(playerId)) return null;

  return (
    <div
      role="status"
      className="z-20 mx-auto my-1 shrink-0 flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2 text-sm font-bold text-white shadow-md"
    >
      <Star className="w-4 h-4 shrink-0 fill-amber-400 text-amber-400" />
      On your shortlist
    </div>
  );
}
