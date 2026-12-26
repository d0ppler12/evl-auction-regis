"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { getAblyClient } from "@/lib/ably-client";
import { motion } from "framer-motion";
import type { SetScore } from "@/lib/set-scores";

type Match = {
  id: string;
  team_a: { name: string; logo_url: string; color_theme: string };
  team_b: { name: string; logo_url: string; color_theme: string };
  sets_team_a: number;
  sets_team_b: number;
  points_team_a: number;
  points_team_b: number;
  current_set: number;
  set_scores: SetScore[] | null;
  status: string;
};

export default function YouTubeLiveScorePage() {
  const [liveMatch, setLiveMatch] = useState<Match | null>(null);

  const hasLiveMatch = Boolean(liveMatch);

  const fetchLiveMatch = (freshAsOf?: number) => {
    fetch(freshAsOf ? `/api/live?t=${freshAsOf}` : "/api/live")
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        return res.json();
      })
      .then((live: Match | null) => setLiveMatch(live))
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
    const onMatchUpdate = (msg: any) => {
      fetchLiveMatch(msg?.timestamp ?? Date.now());
    };
    channel.subscribe("match_updated", onMatchUpdate);

    return () => {
      channel.unsubscribe("match_updated", onMatchUpdate);
    };
  }, []);

  if (!liveMatch) return null; // Fully transparent if no live match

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

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden">
      
      {/* FINISHED SETS, in the same left/right order as the teams below */}
      {finishedSets.length > 0 && (
        <div className="absolute bottom-[7.25rem] inset-x-0 flex justify-center">
          <div className="flex bg-black/90 border-b-2 border-[#D4AF37] shadow-xl">
            {finishedSets.map((set, index) => (
              <div key={index} className="flex items-baseline gap-2 px-4 py-1">
                <span className="text-[0.75rem] font-bold tracking-widest text-[#D4AF37]">
                  SET {index + 1}
                </span>
                <span className="text-lg font-bold tabular-nums text-white">
                  {set[leftKey]}-{set[rightKey]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* BOTTOM SCOREBOARD */}
      <div className="absolute bottom-8 inset-x-0 h-[3.125rem] flex justify-center items-end drop-shadow-2xl">
        
        {/* LEFT TEAM SIDE */}
        <div className="flex h-full items-end drop-shadow-xl">
          {/* Logo Box (Overlapping Top) */}
          <div className="h-[4.375rem] w-[6.25rem] bg-white relative z-20 flex items-center justify-center shadow-lg border-b-[0.375rem]" style={{ borderBottomColor: leftTeam?.color_theme || '#475569' }}>
             {leftTeam?.logo_url ? (
                <div className="absolute -top-6 w-24 h-24 drop-shadow-xl">
                  <Image src={leftTeam.logo_url} alt="Left Team" fill className="object-contain" />
                </div>
              ) : (
                <span className="text-2xl font-black text-black">{leftTeam?.name?.charAt(0)}</span>
              )}
          </div>
          
          {/* Name Box */}
          <div className="h-full bg-black/90 backdrop-blur px-6 flex items-center w-[15.625rem] border-b-[0.375rem]" style={{ borderBottomColor: leftTeam?.color_theme || '#475569' }}>
             <span className="text-xl font-black text-white uppercase truncate tracking-tight">{leftTeam?.name}</span>
          </div>

          {/* Sets Box */}
          <div className="h-full bg-slate-900 w-[5rem] flex flex-col justify-center items-center text-yellow-500 border-b-[0.375rem] border-slate-950">
            <span className="text-[0.6875rem] font-black tracking-widest uppercase leading-none mt-1">SETS</span>
            <span className="text-2xl font-black leading-none mt-0.5">{leftSets}</span>
          </div>

          {/* Points Box */}
          <div className="h-full bg-gradient-to-b from-[#E5C058] to-[#B8860B] w-[5.625rem] flex justify-center items-center text-white border-b-[0.375rem] border-[#8B6508]">
            <motion.span 
              key={`pts-${leftKey}-${leftPoints}`}
              initial={{ scale: 1.5 }} animate={{ scale: 1 }}
              className="text-4xl font-black font-mono drop-shadow-md leading-none"
            >
              {leftPoints}
            </motion.span>
          </div>
        </div>

        {/* CENTER EVL LOGO */}
        <div className="h-[3.75rem] w-[7.5rem] bg-slate-900 relative z-30 flex items-center justify-center shadow-2xl border-x-2 border-slate-800 drop-shadow-2xl">
          <div className="absolute -top-5 w-12 h-12 drop-shadow-[0_5px_10px_rgba(0,0,0,0.5)]">
            <Image src="/evl-logo.png" alt="EVL Logo" fill className="object-contain" />
          </div>
          <div className="absolute bottom-1 text-[#D4AF37] font-black text-[0.625rem] tracking-[0.2em]">
            SET {currentSet}
          </div>
        </div>

        {/* RIGHT TEAM SIDE */}
        <div className="flex h-full items-end drop-shadow-xl">
          {/* Points Box */}
          <div className="h-full bg-gradient-to-b from-[#E5C058] to-[#B8860B] w-[5.625rem] flex justify-center items-center text-white border-b-[0.375rem] border-[#8B6508]">
            <motion.span 
              key={`pts-${rightKey}-${rightPoints}`}
              initial={{ scale: 1.5 }} animate={{ scale: 1 }}
              className="text-4xl font-black font-mono drop-shadow-md leading-none"
            >
              {rightPoints}
            </motion.span>
          </div>

          {/* Sets Box */}
          <div className="h-full bg-slate-900 w-[5rem] flex flex-col justify-center items-center text-yellow-500 border-b-[0.375rem] border-slate-950">
            <span className="text-[0.6875rem] font-black tracking-widest uppercase leading-none mt-1">SETS</span>
            <span className="text-2xl font-black leading-none mt-0.5">{rightSets}</span>
          </div>
          
          {/* Name Box */}
          <div className="h-full bg-black/90 backdrop-blur px-6 flex items-center justify-end w-[15.625rem] border-b-[0.375rem]" style={{ borderBottomColor: rightTeam?.color_theme || '#475569' }}>
             <span className="text-xl font-black text-white uppercase truncate tracking-tight">{rightTeam?.name}</span>
          </div>

          {/* Logo Box (Overlapping Top) */}
          <div className="h-[4.375rem] w-[6.25rem] bg-white relative z-20 flex items-center justify-center shadow-lg border-b-[0.375rem]" style={{ borderBottomColor: rightTeam?.color_theme || '#475569' }}>
             {rightTeam?.logo_url ? (
                <div className="absolute -top-6 w-24 h-24 drop-shadow-xl">
                  <Image src={rightTeam.logo_url} alt="Right Team" fill className="object-contain" />
                </div>
              ) : (
                <span className="text-2xl font-black text-black">{rightTeam?.name?.charAt(0)}</span>
              )}
          </div>
        </div>

      </div>
    </div>
  );
}
