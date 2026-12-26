import { NextResponse } from "next/server";
import { loadFixtures } from "@/lib/fixtures";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // Only the match page needs these, so keep them out of the list everyone loads.
    const fixtures = (await loadFixtures()).map(({ point_log, video_url, ...match }) => match);
    return NextResponse.json(fixtures, {
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=15, stale-while-revalidate=60",
      },
    });
  } catch (err: any) {
    console.error("Public fixtures error:", err);
    return NextResponse.json([], { status: 500 });
  }
}
