"use client";

import { AUCTION_SUMMARY_URL } from "./auction-summary";

type CacheEntry<T = unknown> = {
  data: T;
  updatedAt: number;
};

type FetchCachedOptions<T> = {
  staleTimeMs?: number;
  force?: boolean;
  persist?: boolean;
  mapErrorStatus?: (status: number) => T | undefined;
};

export const SESSION_URL = "/api/players/session";
export const PLAYERS_URL = "/api/public/players";

const STORAGE_PREFIX = "evl_c1:";
const MAX_STORAGE_BYTES = 250_000;

const memoryCache = new Map<string, CacheEntry>();
const inflightRequests = new Map<string, Promise<unknown>>();

function readSessionEntry<T>(key: string): CacheEntry<T> | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (!parsed || typeof parsed.updatedAt !== "number" || !("data" in parsed)) {
      return undefined;
    }
    // Keep sessionStorage entries bounded to 5 minutes so stale data isn't reused indefinitely across reloads.
    if (Date.now() - parsed.updatedAt > 300_000) {
      window.sessionStorage.removeItem(STORAGE_PREFIX + key);
      return undefined;
    }
    memoryCache.set(key, parsed);
    return parsed;
  } catch {
    return undefined;
  }
}

function writeSessionEntry(key: string, entry: CacheEntry) {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(entry);
    if (serialized.length <= MAX_STORAGE_BYTES) {
      window.sessionStorage.setItem(STORAGE_PREFIX + key, serialized);
    }
  } catch {
    // Ignore storage quota or private mode failures.
  }
}

export function getCachedEntry<T>(key: string): CacheEntry<T> | undefined {
  const mem = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (mem) return mem;
  return readSessionEntry<T>(key);
}

export function getCachedData<T>(key: string): T | undefined {
  return getCachedEntry<T>(key)?.data;
}

export function setCachedData<T>(
  key: string,
  data: T,
  options?: { persist?: boolean }
) {
  const entry: CacheEntry<T> = { data, updatedAt: Date.now() };
  memoryCache.set(key, entry);
  if (options?.persist !== false) {
    writeSessionEntry(key, entry);
  }
}

export function invalidateCached(key: string) {
  memoryCache.delete(key);
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(STORAGE_PREFIX + key);
    } catch {
      // ignore
    }
  }
}

export async function fetchCached<T>(
  url: string,
  options: FetchCachedOptions<T> = {}
): Promise<T> {
  const {
    staleTimeMs = 30_000,
    force = false,
    persist = true,
    mapErrorStatus,
  } = options;

  const existing = getCachedEntry<T>(url);
  if (!force && existing && Date.now() - existing.updatedAt < staleTimeMs) {
    return existing.data;
  }

  const inflight = inflightRequests.get(url) as Promise<T> | undefined;
  if (inflight && !force) {
    return inflight;
  }

  const requestPromise = (async () => {
    const res = await fetch(url);
    if (!res.ok) {
      const mapped = mapErrorStatus?.(res.status);
      if (mapped !== undefined) {
        setCachedData(url, mapped, { persist });
        return mapped;
      }
      throw new Error(`Request failed (${res.status}) for ${url}`);
    }
    const data = (await res.json()) as T;
    setCachedData(url, data, { persist });
    return data;
  })().finally(() => {
    inflightRequests.delete(url);
  });

  inflightRequests.set(url, requestPromise);
  return requestPromise;
}

export function prefetchCached(
  url: string,
  staleTimeMs = 30_000,
  persist = true
) {
  if (typeof window === "undefined") return;
  const existing = getCachedEntry(url);
  if (existing && Date.now() - existing.updatedAt < staleTimeMs) return;
  void fetchCached(url, { staleTimeMs, persist }).catch(() => {});
}

const ROUTE_API_PREFETCH_MAP: Record<string, Array<{ url: string; staleMs: number }>> = {
  "/": [
    { url: "/api/public/home", staleMs: 20_000 },
    { url: "/api/public/settings", staleMs: 120_000 },
  ],
  "/teams": [{ url: "/api/public/teams", staleMs: 30_000 }],
  "/players": [
    { url: PLAYERS_URL, staleMs: 30_000 },
    { url: "/api/public/settings", staleMs: 120_000 },
  ],
  "/auction/summary": [{ url: AUCTION_SUMMARY_URL, staleMs: 15_000 }],
  "/points-table": [{ url: "/api/public/standings", staleMs: 30_000 }],
  "/fixtures": [{ url: "/api/public/fixtures", staleMs: 15_000 }],
};

export function prefetchRouteData(href: string) {
  const targets = ROUTE_API_PREFETCH_MAP[href];
  if (!targets) return;
  for (const target of targets) {
    prefetchCached(target.url, target.staleMs);
  }
}
