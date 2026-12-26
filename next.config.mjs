/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ["@ably/pubsub-server"],
    // Files the link preview picture reads while it runs.
    outputFileTracingIncludes: {
      "/match/[id]/preview.jpg": ["./src/assets/Rajdhani-Bold.ttf", "./public/team-logos/**/*"],
    },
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
  async redirects() {
    // Players log in on the registration page; keep old login links working.
    return [{ source: "/players/login", destination: "/register", permanent: false }];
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
        source: "/:file(evl-logo\\.png|evl-hero\\.png|evl-hero\\.jpg|evl-spike-hero\\.jpg|favicon\\.ico)",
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
