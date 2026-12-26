"use client";

import { useEffect, useRef, useState } from "react";
import { Play, RotateCw } from "lucide-react";
import { YOUTUBE_CHANNEL_URL, YOUTUBE_LIVE_EMBED_URL } from "@/lib/youtube";

/**
 * The YouTube stream, shown from the moment a match goes live. It stays until the visitor
 * leaves the page, because the stream runs behind the scoreboard and hiding it when the
 * match is marked completed would cut off the final points.
 */
export default function LiveStream({ isLive }: { isLive: boolean }) {
  const [wasLive, setWasLive] = useState(isLive);
  const [liveCount, setLiveCount] = useState(isLive ? 1 : 0);
  if (isLive !== wasLive) {
    setWasLive(isLive);
    if (isLive) setLiveCount(liveCount + 1);
  }

  // A new key reloads the player for the next match, which may be a new broadcast.
  return liveCount > 0 ? <StreamCard key={liveCount} isLive={isLive} /> : null;
}

function StreamCard({ isLive }: { isLive: boolean }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);

  // Start the video only once it is on screen, to save visitors' mobile data.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || inView) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setInView(true);
      },
      { threshold: 0.5 }
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, [inView]);

  return (
    <section
      aria-labelledby="watch-live-heading"
      className="card-base overflow-hidden"
    >
      <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4">
        <h2
          id="watch-live-heading"
          className="text-xl font-black tracking-tight text-slate-900 uppercase italic flex items-center gap-2"
        >
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              isLive ? "bg-red-600 animate-pulse" : "bg-slate-400"
            }`}
          />
          {isLive ? "Watch Live" : "Match Finished"}
        </h2>
        <a
          href={YOUTUBE_CHANNEL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-slate-950 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all"
        >
          <Play className="w-3.5 h-3.5 fill-current" /> Open YouTube
        </a>
      </div>

      <div className="bg-slate-950">
        <div ref={frameRef} className="relative mx-auto w-full max-w-5xl aspect-video">
          {inView && (
            <iframe
              key={reloadCount}
              src={YOUTUBE_LIVE_EMBED_URL}
              title="Eternia Volleyball League live stream"
              className="absolute inset-0 w-full h-full border-0"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 sm:px-6 py-3">
        <p className="text-sm font-semibold text-slate-600">
          The video starts muted. Use the speaker button in the player for sound.
        </p>
        <button
          type="button"
          onClick={() => setReloadCount((count) => count + 1)}
          className="py-1 text-sm font-bold text-orange-700 hover:text-orange-800 flex items-center gap-1.5"
        >
          <RotateCw className="w-4 h-4" /> Not playing? Reload video
        </button>
      </div>
    </section>
  );
}
