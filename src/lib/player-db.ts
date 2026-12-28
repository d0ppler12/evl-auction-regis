import { and, eq, getTableColumns, isNotNull, or, sql } from "drizzle-orm";
import { db, leagueSettings, players } from "@/db";
import { sqlPublicPhotoExpr } from "@/lib/media-url";

const { photo_url: _photo, password: _password, age: _age, ...lightColumns } = getTableColumns(players);

/** Every player column except the password and age, with inline photos replaced by their short URL. */
export const LIGHT_PLAYER_PROJECTION = {
  ...lightColumns,
  photo_url: sqlPublicPhotoExpr(players.id, players.photo_url),
};

/** The current season's name, read inside the query that uses it. */
export const CURRENT_SEASON_LABEL = sql<string>`(select ${leagueSettings.current_season_label} from ${leagueSettings} where ${leagueSettings.id} = 1)`;

/**
 * Players in this season's auction: approved with an entry this season, or already in a team or on
 * the block. A season rollover clears confirmed_season, so past players have none until they register.
 */
export const IN_THIS_AUCTION = or(
  and(eq(players.status, "approved"), isNotNull(players.confirmed_season)),
  isNotNull(players.team_id),
  eq(players.auction_status, "in_auction")
);

export const PLAYER_FIELDS = [
  "full_name",
  "phone_number",
  "wing_building",
  "jersey_name",
  "jersey_size",
  "jersey_number",
  "utr_number",
  "playing_position",
  "volleyball_experience",
  "previous_tournament_experience",
  "photo_url",
  "instagram_id",
  "base_price",
  "status",
  "auction_status",
  "team_id",
  "sold_price",
  "previous_team_id",
  "previous_sold_price",
  "confirmed_season",
  "gender",
  "email",
  "password",
] as const;

const INT_FIELDS = new Set([
  "jersey_number",
  "base_price",
  "sold_price",
  "previous_sold_price",
]);

export function pickPlayerFields(body: Record<string, unknown>) {
  const result: Record<string, unknown> = {};
  for (const key of PLAYER_FIELDS) {
    if (key in body) {
      const val = body[key];
      if (INT_FIELDS.has(key)) {
        if (val === "" || val === null || val === undefined) {
          result[key] = null;
        } else {
          const parsed = Number(val);
          result[key] = Number.isNaN(parsed) ? null : parsed;
        }
      } else if ((key === "team_id" || key === "previous_team_id") && val === "") {
        result[key] = null;
      } else {
        result[key] = val;
      }
    }
  }
  return result;
}

export async function updatePlayerById(
  id: string,
  updates: Record<string, unknown>
) {
  const sanitized = pickPlayerFields(updates);
  if (Object.keys(sanitized).length === 0) {
    const [existing] = await db
      .select(LIGHT_PLAYER_PROJECTION)
      .from(players)
      .where(eq(players.id, id));
    if (!existing) throw new Error("Player not found");
    return existing;
  }

  const [updated] = await db
    .update(players)
    .set(sanitized as Partial<typeof players.$inferInsert>)
    .where(eq(players.id, id))
    .returning(LIGHT_PLAYER_PROJECTION);

  if (!updated) {
    throw new Error("Player not found");
  }

  return updated;
}
