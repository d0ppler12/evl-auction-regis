/** The admin's login pass: when it expires, and a signature only this server can make. */
export const ADMIN_COOKIE = "admin_token";
export const ADMIN_SESSION_SECONDS = 60 * 60 * 24; // 1 day

const encoder = new TextEncoder();

/**
 * Has no fallback, so without its settings the admin stays locked instead of open.
 * The password is part of the key, so changing it signs every admin out.
 */
async function getKey() {
  const secret = process.env.AUTH_SECRET;
  const password = process.env.ADMIN_PASSWORD;
  if (!secret || !password) return null;
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(JSON.stringify(["admin-session", secret, password])),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

/** A new login pass, or null when the site's admin settings are missing. */
export async function createAdminSession() {
  const key = await getKey();
  if (!key) return null;
  const expiresAt = String(Date.now() + ADMIN_SESSION_SECONDS * 1000);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(expiresAt));
  return `${expiresAt}.${Buffer.from(signature).toString("hex")}`;
}

export async function isValidAdminSession(session: string | undefined) {
  const [, expiresAt, signature] = session?.match(/^(\d{13})\.([0-9a-f]{64})$/) ?? [];
  if (!expiresAt || Number(expiresAt) <= Date.now()) return false;
  const key = await getKey();
  if (!key) return false;
  return crypto.subtle.verify(
    "HMAC",
    key,
    Buffer.from(signature, "hex"),
    encoder.encode(expiresAt)
  );
}
