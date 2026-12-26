export const YOUTUBE_CHANNEL_URL = "https://www.youtube.com/@EterniaVolleyball";

// The embedded player only accepts the channel's id, not its @handle.
const YOUTUBE_CHANNEL_ID = "UC14lEtL78Tmuam7WE2j5wAQ";

/** Plays whatever the channel is streaming right now. Browsers only autoplay muted video. */
export const YOUTUBE_LIVE_EMBED_URL = `https://www.youtube.com/embed/live_stream?channel=${YOUTUBE_CHANNEL_ID}&autoplay=1&mute=1&playsinline=1&rel=0`;
