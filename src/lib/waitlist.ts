import { and, eq, sql } from "drizzle-orm";
import { db, players } from "@/db";
import { CURRENT_SEASON_LABEL, LIGHT_PLAYER_PROJECTION } from "@/lib/player-db";
import { DEFAULT_REGISTRATION_LIMIT } from "@/lib/registration-limit";

/** Registered this season, but every place was taken. */
export const WAITLISTED = "waitlisted";

const REGISTRATION_LIMIT = sql`coalesce((select registration_limit from league_settings where id = 1), ${DEFAULT_REGISTRATION_LIMIT}::int)`;

/** Everyone entered this season holds a place, approved or not, unless they are waiting or rejected. */
const PLACES_TAKEN = sql`(
  select count(*) from players p
  where p.team_id is not null
    or (p.confirmed_season is not null and coalesce(p.status, 'pending') not in ('waitlisted', 'rejected'))
)`;

export const REGISTRATION_FULL = sql<boolean>`${PLACES_TAKEN} >= ${REGISTRATION_LIMIT}`;

/** The columns of a new entry. It starts on the waitlist, and `fillPlaces` moves it on if there is room. */
export const NEW_ENTRY = {
  status: WAITLISTED,
  // Not now(), which is the time before the wait for `lockPlaces` and could put two entries out of order.
  season_registered_at: sql`clock_timestamp()`,
};

/**
 * Must come first in every batch that uses `fillPlaces`, so that two changes at the same moment
 * can't both take the last place.
 */
export const lockPlaces = () => db.execute(sql`select pg_advisory_xact_lock(hashtext('season_places'))`);

/**
 * Gives free places to the players who have waited longest. Returning players skip admin review.
 * If the limit was lowered below the places taken, nobody loses theirs and nobody moves up.
 */
export const fillPlaces = () =>
  db
    .update(players)
    .set({
      status: sql`case
        when ${players.previous_team_id} is not null
          or jsonb_array_length(coalesce(${players.season_history}, '[]'::jsonb)) > 0
        then 'approved' else 'pending' end`,
    })
    .where(
      sql`${players.id} in (
        select w.id from players w
        where w.status = ${WAITLISTED} and w.confirmed_season is not null
        order by w.season_registered_at, w.created_at, w.id
        limit greatest(0, ${REGISTRATION_LIMIT} - ${PLACES_TAKEN})
      )`
    )
    .returning({ id: players.id, full_name: players.full_name });

/**
 * Enters an existing player for the season, on the waitlist if it is full. Does nothing if they
 * are already entered. A player entered under an older name of the season keeps their place.
 */
const enterSeason = (playerId: string, seasonLabel: unknown) =>
  db
    .update(players)
    .set({
      confirmed_season: sql`${seasonLabel}`,
      status: sql`case when ${players.confirmed_season} is null then ${WAITLISTED} else ${players.status} end`,
      season_registered_at: sql`case when ${players.confirmed_season} is null then clock_timestamp() else ${players.season_registered_at} end`,
    })
    .where(
      and(eq(players.id, playerId), sql`${players.confirmed_season} is distinct from ${seasonLabel}`)
    );

export async function registerForSeason(playerId: string, seasonLabel: string) {
  await db.batch([lockPlaces(), enterSeason(playerId, seasonLabel), fillPlaces()]);
}

/** Approves a player, unless they are on the waitlist. */
export const approveUnlessWaiting = (playerId: string) =>
  db
    .update(players)
    .set({ status: "approved" })
    .where(
      and(eq(players.id, playerId), sql`${players.status} is distinct from ${WAITLISTED}`)
    );

/** Approves a player, entering them for the season first if needed. They wait if it is full. */
export async function approveForSeason(playerId: string) {
  const [, , , , rows] = await db.batch([
    lockPlaces(),
    db
      .update(players)
      .set({
        confirmed_season: CURRENT_SEASON_LABEL,
        ...NEW_ENTRY,
      })
      .where(and(eq(players.id, playerId), sql`${players.confirmed_season} is null`)),
    fillPlaces(),
    approveUnlessWaiting(playerId),
    db.select(LIGHT_PLAYER_PROJECTION).from(players).where(eq(players.id, playerId)),
  ]);
  return rows[0] ?? null;
}

/** 1 for the player who gets the next free place, or null when the player isn't waiting. */
export async function getWaitlistPosition(playerId: string): Promise<number | null> {
  const { rows } = await db.execute<{ position: number }>(sql`
    select position from (
      select id, row_number() over (order by season_registered_at, created_at, id)::int as position
      from players
      where status = ${WAITLISTED} and confirmed_season is not null
    ) waiting
    where id = ${playerId}`);
  return rows[0]?.position ?? null;
}
