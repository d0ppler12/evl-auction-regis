/** Used when the league has no saved settings yet. */
export const DEFAULT_SQUAD_SIZE = 7;
export const MAX_SQUAD_SIZE = 30;

const FALLBACK_BASE_PRICE = 1000;

type AuctionPlayer = {
  team_id?: string | null;
  auction_status?: string | null;
  base_price?: number | null;
};

export type TeamLimit = {
  playerCount: number;
  /** The most the team can bid for one player, or null once its squad is full. */
  maxBid: number | null;
};

/**
 * What each team can still bid while keeping the lowest base price for every other place it
 * has to fill. A bid the team is leading with isn't taken off: its limit for that player is
 * the same however high the bidding is.
 */
export function getTeamLimits(
  teams: Array<{ id: string; purse_remaining?: number | null }>,
  players: AuctionPlayer[],
  squadSize: number
): Map<string, TeamLimit> {
  const counts = new Map<string, number>();
  let lowestBasePrice = Infinity;
  for (const { team_id, auction_status, base_price } of players) {
    if (auction_status === "sold" && team_id) counts.set(team_id, (counts.get(team_id) ?? 0) + 1);
    // Players still waiting for approval have a base price of 0.
    if (base_price && base_price > 0) lowestBasePrice = Math.min(lowestBasePrice, base_price);
  }
  const reserve = Number.isFinite(lowestBasePrice) ? lowestBasePrice : FALLBACK_BASE_PRICE;

  return new Map(
    teams.map((team) => {
      const playerCount = counts.get(team.id) ?? 0;
      const otherPlaces = squadSize - playerCount - 1;
      const maxBid =
        otherPlaces < 0 ? null : Math.max(0, (team.purse_remaining ?? 0) - otherPlaces * reserve);
      return [team.id, { playerCount, maxBid }];
    })
  );
}
