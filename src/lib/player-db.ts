import { eq } from "drizzle-orm";
import { db, players } from "@/db";

export const PLAYER_FIELDS = [
  "full_name",
  "age",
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
  "age",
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
    const [existing] = await db.select().from(players).where(eq(players.id, id));
    if (!existing) throw new Error("Player not found");
    return existing;
  }

  const [updated] = await db
    .update(players)
    .set(sanitized as Partial<typeof players.$inferInsert>)
    .where(eq(players.id, id))
    .returning();

  if (!updated) {
    throw new Error("Player not found");
  }

  return updated;
}
