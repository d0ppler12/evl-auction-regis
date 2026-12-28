import { and, eq, isNull, sql } from "drizzle-orm";
import { db, matches } from "@/db";
import { revalidateMatchData } from "@/lib/public-cache";

const API_URL = "https://www.googleapis.com/youtube/v3";

/** Every public video and stream of youtube.com/@EterniaVolleyball. */
const UPLOADS_PLAYLIST_ID = "UU14lEtL78Tmuam7WE2j5wAQ";

// Open a little early, so nobody misses the first serve.
const LEAD_IN_SECONDS = 10;

function getVideoUrl(videoId: string, seconds: number) {
  const url = `https://www.youtube.com/watch?v=${videoId}`;
  return seconds > 0 ? `${url}&t=${seconds}s` : url;
}

/** Reads the times YouTube puts in links: "754", "754s" or "1h2m3s". */
function parseVideoSeconds(value: string | null) {
  const [, h, m, s] = value?.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/) ?? [];
  return Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Number(s ?? 0);
}

/** Cleans a YouTube link pasted by the admin. Empty means no video. */
export function parseVideoUrl(value: unknown): string | null {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return null;

  let url: URL | null = null;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    // Reported below with every other bad link.
  }
  const host = url?.hostname.replace(/^(www|m)\./, "");
  const id =
    host === "youtu.be"
      ? url?.pathname.slice(1)
      : host === "youtube.com"
        ? url?.searchParams.get("v") ?? url?.pathname.match(/^\/live\/([^/]+)/)?.[1]
        : null;
  if (!url || !id || !/^[\w-]{11}$/.test(id)) throw new Error("Paste a link to a YouTube video");
  return getVideoUrl(id, parseVideoSeconds(url.searchParams.get("t")));
}

export type Stream = { id: string; start: number; end: number };

async function callYouTube(path: string, params: Record<string, string>) {
  const res = await fetch(`${API_URL}/${path}?${new URLSearchParams(params)}`, {
    headers: { "X-Goog-Api-Key": process.env.YOUTUBE_API_KEY ?? "" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`YouTube answered ${res.status}: ${await res.text()}`);
  return res.json();
}

/** The channel's newest streams. One that is still running has no end yet. */
async function loadStreams(): Promise<Stream[]> {
  const uploads = await callYouTube("playlistItems", {
    part: "contentDetails",
    playlistId: UPLOADS_PLAYLIST_ID,
    maxResults: "50",
  });
  const ids = uploads.items.map((item: any) => item.contentDetails.videoId);
  const videos = await callYouTube("videos", { part: "liveStreamingDetails", id: ids.join(",") });

  return videos.items.flatMap(({ id, liveStreamingDetails: live }: any) =>
    live?.actualStartTime
      ? [
          {
            id,
            start: Date.parse(live.actualStartTime),
            end: live.actualEndTime ? Date.parse(live.actualEndTime) : Infinity,
          },
        ]
      : []
  );
}

/** Links to the stream that shows the match's start, or else to one that began during the match. */
export function findVideoUrl(streams: Stream[], startedAt: number, endedAt: number) {
  const stream =
    streams.find(({ start, end }) => start <= startedAt && startedAt < end) ??
    streams
      .filter(({ start }) => start > startedAt && start < endedAt)
      .sort((a, b) => a.start - b.start)[0];
  if (!stream) return null;

  const seconds = Math.floor((startedAt - stream.start) / 1000) - LEAD_IN_SECONDS;
  return getVideoUrl(stream.id, Math.max(0, seconds));
}

/** Finds the video of every recently finished match that has none, so a missed one is retried. */
export async function saveMatchVideos() {
  if (!process.env.YOUTUBE_API_KEY) return;

  const waiting = await db
    .select({ id: matches.id, started_at: matches.started_at, ended_at: matches.ended_at })
    .from(matches)
    .where(
      and(
        eq(matches.status, "completed"),
        isNull(matches.video_url),
        sql`${matches.started_at} > now() - interval '30 days'`
      )
    );
  if (waiting.length === 0) return;

  const streams = await loadStreams();
  let saved = false;
  for (const { id, started_at, ended_at } of waiting) {
    if (!started_at || !ended_at) continue;
    const video_url = findVideoUrl(streams, Date.parse(started_at), Date.parse(ended_at));
    if (!video_url) continue;
    // A link the admin pasted meanwhile stays.
    await db
      .update(matches)
      .set({ video_url })
      .where(and(eq(matches.id, id), isNull(matches.video_url)));
    saved = true;
  }
  if (saved) revalidateMatchData();
}
