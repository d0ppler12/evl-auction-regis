"use client";

import { createClient, type PubSubClient } from "@ably/pubsub-device";

let _realtimeClient: PubSubClient | null = null;

function getPersistentClientId(): string {
  if (typeof window === "undefined") return "evl-ssr";
  const storageKey = "evl_ably_client_id";
  let existing = window.localStorage.getItem(storageKey);
  if (!existing) {
    existing =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? `evl-${crypto.randomUUID()}`
        : `evl-${Math.random().toString(36).slice(2)}-${Date.now()}`;
    window.localStorage.setItem(storageKey, existing);
  }
  return existing;
}

/**
 * Returns a shared browser Ably Pub/Sub device client authenticated via `/api/ably-auth`.
 * Reuses a persistent clientId in localStorage to satisfy Ably MAU rules without inflating MAUs.
 */
export function getAblyClient(): PubSubClient {
  if (_realtimeClient) return _realtimeClient;

  const clientId = getPersistentClientId();
  _realtimeClient = createClient({
    clientId,
    authUrl: `/api/ably-auth?clientId=${encodeURIComponent(clientId)}`,
    autoConnect: typeof window !== "undefined",
    // Pages poll while disconnected, so retry gently: each attempt is a request to our server.
    disconnectedRetryTimeout: 60_000,
    suspendedRetryTimeout: 120_000,
  });

  return _realtimeClient;
}
