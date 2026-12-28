import { and, eq, sql } from "drizzle-orm";
import { db, matches } from "@/db";
import { revalidateMatchData } from "@/lib/public-cache";

const API_URL = "https://www.googleapis.com/youtube/v3";

/** Every public video and stream of youtube.com/@EterniaVolleyball. */
const UPLOADS_PLAYLIST_ID = "UU14lEtL78Tmuam7WE2j5wAQ";

// A match's start is its first point, so open early enough to show the teams and the first serve.
const LEAD_IN_SECONDS = 60;

// A stream that dropped almost at once isn't worth a button.
const SHORTEST_PART_MS = 30_000;

const MAX_VIDEOS = 6;

/** Links to streams keep YouTube's /live/ address, which tells them apart from highlights. */
function getVideoUrl(videoId: string, seconds: number, isStream: boolean) {
  const url = `https://www.youtube.com/${isStream ? "live/" : "watch?v="}${videoId}`;
  return seconds > 0 ? `${url}${isStream ? "?" : "&"}t=${seconds}` : url;
}

/** Reads the times YouTube puts in links: "754", "754s" or "1h2m3s". */
function parseVideoSeconds(value: string | null) {
  const [, h, m, s] = value?.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/) ?? [];
  return Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Number(s ?? 0);
}

function parseVideoUrl(text: string) {
  let url: URL | null = null;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    // Reported below with every other bad link.
  }
  const host = url?.hostname.replace(/^(www|m)\./, "");
  const streamId = host === "youtube.com" ? url?.pathname.match(/^\/live\/([^/]+)/)?.[1] : null;
  const id =
    host === "youtu.be"
      ? url?.pathname.slice(1)
      : host === "youtube.com"
        ? streamId ?? url?.searchParams.get("v")
        : null;
  if (!url || !id || !/^[\w-]{11}$/.test(id)) throw new Error("Paste a link to a YouTube video");
  return getVideoUrl(id, parseVideoSeconds(url.searchParams.get("t")), Boolean(streamId));
}

/** Cleans the YouTube links pasted by the admin, separated by spaces or new lines. */
export function parseVideoUrls(value: unknown): string[] {
  if (typeof value !== "string") throw new Error("Paste a link to a YouTube video");
  const urls = value.split(/\s+/).filter(Boolean).map(parseVideoUrl);
  if (urls.length > MAX_VIDEOS) throw new Error(`Paste up to ${MAX_VIDEOS} links for a match`);
  return urls;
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

/** Links to every stream that shows part of the match, because a stream can stop and restart. */
export function findVideoUrls(streams: Stream[], startedAt: number, endedAt: number) {
  const parts = streams
    .map((stream) => ({
      ...stream,
      shownMs: Math.min(stream.end, endedAt) - Math.max(stream.start, startedAt),
    }))
    .filter(({ shownMs }) => shownMs > 0)
    .sort((a, b) => a.start - b.start);
  const longParts = parts.filter(({ shownMs }) => shownMs >= SHORTEST_PART_MS);

  return (longParts.length > 0 ? longParts : parts.slice(0, 1))
    .slice(0, MAX_VIDEOS)
    .map(({ id, start }) => {
      const seconds = Math.floor((startedAt - start) / 1000) - LEAD_IN_SECONDS;
      return getVideoUrl(id, Math.max(0, seconds), true);
    });
}

const hasNoVideo = sql`${matches.video_urls} = '[]'::jsonb`;

/** Finds the video of every recently finished match that has none, so a missed one is retried. */
export async function saveMatchVideos() {
  if (!process.env.YOUTUBE_API_KEY) return;

  const waiting = await db
    .select({ id: matches.id, started_at: matches.started_at, ended_at: matches.ended_at })
    .from(matches)
    .where(
      and(
        eq(matches.status, "completed"),
        hasNoVideo,
        sql`${matches.started_at} > now() - interval '30 days'`
      )
    );
  if (waiting.length === 0) return;

  const streams = await loadStreams();
  let saved = false;
  for (const { id, started_at, ended_at } of waiting) {
    if (!started_at || !ended_at) continue;
    const video_urls = findVideoUrls(streams, Date.parse(started_at), Date.parse(ended_at));
    if (video_urls.length === 0) continue;
    // A link the admin pasted meanwhile stays.
    await db
      .update(matches)
      .set({ video_urls })
      .where(and(eq(matches.id, id), hasNoVideo));
    saved = true;
  }
  if (saved) revalidateMatchData();
}
