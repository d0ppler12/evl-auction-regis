export const YOUTUBE_CHANNEL_URL = "https://www.youtube.com/@EterniaVolleyball";

// The embedded player only accepts the channel's id, not its @handle.
const YOUTUBE_CHANNEL_ID = "UC14lEtL78Tmuam7WE2j5wAQ";

/** Plays whatever the channel is streaming right now. Browsers only autoplay muted video. */
export const YOUTUBE_LIVE_EMBED_URL = `https://www.youtube.com/embed/live_stream?channel=${YOUTUBE_CHANNEL_ID}&autoplay=1&mute=1&playsinline=1&rel=0`;

function parseStartSeconds(value: string | null) {
  const match = value?.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  if (!match) return 0;
  const [hours, minutes, seconds] = match.slice(1).map((part) => Number(part ?? 0));
  return hours * 3600 + minutes * 60 + seconds;
}

/** Reads any kind of YouTube video link, with its start time. Null for other links. */
export function parseYouTubeUrl(value: string): { id: string; start: number } | null {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol)) return null;

  const host = url.hostname.replace(/^(www|m)\./, "");
  const [first, second] = url.pathname.split("/").filter(Boolean);
  let id: string | null | undefined;
  if (host === "youtu.be") id = first;
  else if (host === "youtube.com") {
    id = ["live", "embed", "shorts"].includes(first) ? second : url.searchParams.get("v");
  }
  if (!id || !/^[\w-]{11}$/.test(id)) return null;
  return { id, start: parseStartSeconds(url.searchParams.get("t") ?? url.searchParams.get("start")) };
}

/** Checks a recording link sent by the admin pages. Null when it was left empty. */
export function parseVideoUrl(value: unknown): string | null {
  const url = typeof value === "string" ? value.trim() : "";
  if (!url) return null;
  if (!parseYouTubeUrl(url)) throw new Error("The recording must be a link to a YouTube video");
  return url;
}
