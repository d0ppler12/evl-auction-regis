import crypto from "node:crypto";
import { AnyColumn, sql } from "drizzle-orm";

export function getMediaHash(value: string): string {
  return crypto.createHash("sha1").update(value).digest("hex").slice(0, 10);
}

/**
 * Computes the public immutable photo URL directly inside Postgres so bulky base64
 * image blobs are never transferred over the network on list or profile queries.
 */
export function sqlPublicPhotoExpr(idCol: AnyColumn, photoCol: AnyColumn) {
  return sql<string | null>`CASE
    WHEN ${photoCol} IS NULL OR ${photoCol} = '' THEN NULL
    WHEN ${photoCol} = 'placeholder' THEN 'placeholder'
    WHEN ${photoCol} LIKE 'data:image/%' THEN '/api/players/' || ${idCol}::text || '/photo/' || substr(md5(${photoCol}), 1, 10)
    ELSE ${photoCol}
  END`;
}

/**
 * Replaces bulky `data:image/...` base64 strings with a versioned, immutable-cached endpoint URL.
 * External URLs or local static paths are returned as-is.
 */
export function toPublicPhotoUrl(
  playerId: string,
  photoUrl: string | null | undefined
): string | null {
  if (!photoUrl) return null;
  if (!photoUrl.startsWith("data:image/")) return photoUrl;
  const hash = getMediaHash(photoUrl);
  return `/api/players/${playerId}/photo/${hash}`;
}

export function toPublicLogoUrl(
  teamId: string,
  logoUrl: string | null | undefined
): string | null {
  if (!logoUrl) return null;
  if (!logoUrl.startsWith("data:image/")) return logoUrl;
  const hash = getMediaHash(logoUrl);
  return `/api/teams/${teamId}/logo-image/${hash}`;
}

export function parseDataImage(
  dataUrl: string
): { contentType: string; buffer: Buffer } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) return null;
  return {
    contentType: match[1],
    buffer: Buffer.from(match[2], "base64"),
  };
}
