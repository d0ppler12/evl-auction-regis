import { NextRequest, NextResponse } from "next/server";
import { loadFixtures } from "@/lib/fixtures";
import { getCalendarEvent, toIcsFile } from "@/lib/match-calendar";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    // Reuses the cached fixtures list, so a tap doesn't reach Neon.
    const match = (await loadFixtures()).find((m) => m.id === params.id);
    const event = match && getCalendarEvent(match, request.nextUrl.origin);
    if (!event) {
      return NextResponse.json({ error: "Match not found or not scheduled yet" }, { status: 404 });
    }

    return new NextResponse(toIcsFile(params.id, event), {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        // Inline makes iPhones open the "Add to Calendar" screen instead of saving a file.
        "Content-Disposition": 'inline; filename="evl-match.ics"',
        "Cache-Control": "public, max-age=0, s-maxage=15, stale-while-revalidate=60",
      },
    });
  } catch (err) {
    console.error("Match calendar error:", err);
    return NextResponse.json({ error: "Could not load the match" }, { status: 500 });
  }
}
