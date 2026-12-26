import crypto from "node:crypto";
import { inArray } from "drizzle-orm";
import { sendNotification, WebPushError } from "web-push";
import { db, pushSubscriptions } from "@/db";

export type PushMessage = {
  title: string;
  body: string;
  /** Page to open when the alert is tapped. */
  url: string;
  /** A newer alert with the same tag replaces the older one. */
  tag: string;
};

type Subscription = Pick<typeof pushSubscriptions.$inferSelect, "endpoint" | "p256dh" | "auth">;

// Push services use this to reach the sender if something goes wrong.
const CONTACT_URL = "https://www.eterniavolleyball.com";
const PARALLEL_SENDS = 50;

// The server posts to whatever address a phone registers, so accept only real push services.
const PUSH_SERVICES = [
  "fcm.googleapis.com",
  ".push.apple.com",
  ".push.services.mozilla.com",
  ".notify.windows.com",
];

export function isPushServiceUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2000) return false;
  try {
    const { protocol, hostname, port } = new URL(value);
    return (
      protocol === "https:" &&
      !port &&
      PUSH_SERVICES.some((s) => (s.startsWith(".") ? hostname.endsWith(s) : hostname === s))
    );
  } catch {
    return false;
  }
}

/** The key phones need to sign up, worked out from the private key. Null when alerts aren't set up. */
export function getVapidPublicKey(): string | null {
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!privateKey) return null;
  const ecdh = crypto.createECDH("prime256v1");
  ecdh.setPrivateKey(Buffer.from(privateKey, "base64url"));
  return ecdh.getPublicKey().toString("base64url");
}

/** Sends one message to many phones, and forgets the phones that have turned alerts off. */
export async function sendPush(
  subscriptions: Subscription[],
  message: PushMessage,
  ttlSeconds: number
) {
  const publicKey = getVapidPublicKey();
  if (!publicKey) throw new Error("VAPID_PRIVATE_KEY is not configured");
  const options = {
    vapidDetails: {
      subject: CONTACT_URL,
      publicKey,
      privateKey: process.env.VAPID_PRIVATE_KEY!,
    },
    TTL: ttlSeconds,
    urgency: "high" as const,
    timeout: 10_000,
  };
  const payload = JSON.stringify(message);
  const gone: string[] = [];

  for (let i = 0; i < subscriptions.length; i += PARALLEL_SENDS) {
    await Promise.all(
      subscriptions.slice(i, i + PARALLEL_SENDS).map(async ({ endpoint, p256dh, auth }) => {
        try {
          await sendNotification({ endpoint, keys: { p256dh, auth } }, payload, options);
        } catch (err) {
          const status = err instanceof WebPushError ? err.statusCode : undefined;
          if (status === 404 || status === 410) gone.push(endpoint);
          else console.error(`Push failed (${status ?? "network"}):`, err);
        }
      })
    );
  }

  if (gone.length > 0) {
    await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.endpoint, gone));
  }
}
