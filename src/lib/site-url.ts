/** The address link previews point at. Production never uses a deployment's own private address. */
export const SITE_URL =
  process.env.VERCEL_ENV === "production"
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "evl-auction-regis.vercel.app"}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_BRANCH_URL ?? process.env.VERCEL_URL}`
      : `http://localhost:${process.env.PORT ?? 3000}`;
