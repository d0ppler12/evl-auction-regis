/** Small version of a player photo, for cards and lists. Other URLs are returned as-is. */
export function toPhotoThumbUrl(photoUrl: string): string {
  return photoUrl.startsWith("/api/players/") ? `${photoUrl}?thumb` : photoUrl;
}
