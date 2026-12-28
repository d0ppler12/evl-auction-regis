/**
 * Whether a link opens a live stream's recording. YouTube shares those as youtube.com/live/...,
 * and a start time means the match is part of a longer video. Any other video is highlights.
 */
function isReplay(link: string) {
  try {
    const url = new URL(link);
    return url.pathname.startsWith("/live/") || !/^0?s?$/.test(url.searchParams.get("t") ?? "");
  } catch {
    return false;
  }
}

/** The match page's buttons. A stream that restarted during the match has a replay per part. */
export function getVideoButtons(links: string[]) {
  const replays = links.filter(isReplay);
  const highlights = links.filter((link) => !isReplay(link));
  return [
    ...replays.map((url, index) => ({
      url,
      label: replays.length > 1 ? `Watch live replay, part ${index + 1}` : "Watch live replay",
    })),
    ...highlights.map((url, index) => ({
      url,
      label: highlights.length > 1 ? `Watch highlights ${index + 1}` : "Watch highlights",
    })),
  ];
}
