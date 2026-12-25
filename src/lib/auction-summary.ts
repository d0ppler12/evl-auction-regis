export const AUCTION_SUMMARY_URL = "/api/public/auction-summary";

export type SoldPlayer = {
  id: string;
  full_name: string;
  photo_url: string | null;
  team_id: string | null;
  sold_price: number;
};

export type SummaryTeam = {
  id: string;
  name: string;
  logo_url: string | null;
  color_theme: string | null;
  total_purse: number | null;
  purse_remaining: number | null;
};

export type AuctionSummary = {
  teams: SummaryTeam[];
  /** Sold players, highest price first. */
  soldPlayers: SoldPlayer[];
};

export function formatPoints(value: number | null | undefined): string {
  return `${(value ?? 0).toLocaleString("en-IN")} pts`;
}
