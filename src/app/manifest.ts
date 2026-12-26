import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    // Phones use the id to recognise an installed app, so it must never change.
    id: "/",
    name: "Eternia Volleyball League",
    short_name: "EVL",
    description: "Live scores, fixtures, teams and the player auction.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#FFFBF5",
    theme_color: "#FFFFFF",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
