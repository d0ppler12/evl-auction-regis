// Every admin auction action stamps `updated_at`. After this long without one, the
// auction is over (or on a long break) and pages stop treating it as live.
const LIVE_WINDOW_MS = 20 * 60 * 1000;

export function isAuctionLive(updatedAt: string | null | undefined): boolean {
  return Date.now() - Date.parse(updatedAt ?? "") < LIVE_WINDOW_MS;
}
