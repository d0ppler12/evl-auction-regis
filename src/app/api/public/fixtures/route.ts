import { NextResponse } from "next/server";
import { loadFixtures } from "@/lib/fixtures";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // Only the match page needs this, so keep it out of the list everyone loads.
    const fixtures = (await loadFixtures()).map(({ point_log, ...match }) => match);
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
