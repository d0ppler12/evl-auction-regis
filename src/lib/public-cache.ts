import crypto from "node:crypto";
import { revalidateTag, unstable_cache } from "next/cache";

const PUBLIC_DATA_TAG = "public-data";
const MATCH_DATA_TAG = "match-data";
const PAST_SEASONS_TAG = "past-seasons";

// Upper bound on staleness for edits made outside the site (e.g. in the Neon console).
const MAX_AGE_SECONDS = 1800;
const PAST_SEASONS_MAX_AGE_SECONDS = 86400;

// Previews can use different databases and code versions, so never share entries between them.
const CACHE_SCOPE = [
  crypto
    .createHash("sha1")
    .update(process.env.DATABASE_URL ?? "")
    .digest("hex")
    .slice(0, 12),
  process.env.VERCEL_GIT_COMMIT_SHA ?? "local",
];

/**
 * Keeps a public query result in Next's data cache so repeat visits don't wake Neon.
 * Every route that changes public data must call `revalidatePublicData()`.
 *
 * Pass `usesMatches: false` when the result has nothing from matches or standings, so it
 * stays cached while a match is being scored.
 */
export function cachePublicData<Args extends unknown[], T>(
  name: string,
  load: (...args: Args) => Promise<T>,
  { usesMatches = true }: { usesMatches?: boolean } = {}
) {
  return unstable_cache(load as (...args: any[]) => Promise<T>, [name, ...CACHE_SCOPE], {
    tags: usesMatches ? [PUBLIC_DATA_TAG, MATCH_DATA_TAG] : [PUBLIC_DATA_TAG],
    revalidate: MAX_AGE_SECONDS,
  }) as (...args: Args) => Promise<T>;
}

export function revalidatePublicData() {
  revalidateTag(PUBLIC_DATA_TAG);
}

/** For a change to a match only. Every point scored calls this, so players and teams stay cached. */
export function revalidateMatchData() {
  revalidateTag(MATCH_DATA_TAG);
}

/**
 * Caches archived seasons under their own tag, so live score and admin edits don't
 * make Neon reload data that only changes when a season is archived.
 */
export function cachePastSeasons<Args extends unknown[], T>(
  name: string,
  load: (...args: Args) => Promise<T>
) {
  return unstable_cache(load as (...args: any[]) => Promise<T>, [name, ...CACHE_SCOPE], {
    tags: [PAST_SEASONS_TAG],
    revalidate: PAST_SEASONS_MAX_AGE_SECONDS,
  }) as (...args: Args) => Promise<T>;
}

export function revalidatePastSeasons() {
  revalidateTag(PAST_SEASONS_TAG);
}
