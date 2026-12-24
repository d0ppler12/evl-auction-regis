/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ["@ably/pubsub-server"],
  },
  images: {
    // Serve pre-compressed photos & local PNG logos directly from Vercel's CDN without hitting Hobby's 1,000 optimization cap
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/team-logos/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, s-maxage=31536000, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/:file(evl-logo\\.png|evl-hero\\.png|evl-hero\\.jpg|evl-spike-hero\\.jpg|enser_logo\\.png|namhra_logo\\.png|wendys_logo\\.png|favicon\\.ico)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, s-maxage=31536000, stale-while-revalidate=86400",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
