import { NextRequest, NextResponse } from "next/server";
import { createHttpClient } from "@ably/pubsub-server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const apiKey = process.env.ABLY_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "ABLY_API_KEY is not configured" },
        { status: 503 }
      );
    }

    const clientId = req.nextUrl.searchParams.get("clientId") || "evl-guest";
    const client = createHttpClient({ key: apiKey });
    const tokenRequest = await client.auth.createTokenRequest({
      clientId,
      capability: {
        evl_auction_sync: ["subscribe"],
        evl_fixtures_sync: ["subscribe"],
      },
    });

    return NextResponse.json(tokenRequest, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to create Ably token request" },
      { status: 500 }
    );
  }
}
