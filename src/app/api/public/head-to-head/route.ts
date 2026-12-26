import { NextRequest, NextResponse } from "next/server";
import { loadHeadToHead } from "@/lib/head-to-head";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const teamA = req.nextUrl.searchParams.get("a");
  const teamB = req.nextUrl.searchParams.get("b");
  if (!teamA || !teamB) {
    return NextResponse.json({ error: "Two teams are needed" }, { status: 400 });
  }

  try {
    return NextResponse.json(await loadHeadToHead(teamA, teamB), {
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
      },
    });
  } catch (err) {
    console.error("Head to head error:", err);
    return NextResponse.json({ error: "Could not load head to head" }, { status: 500 });
  }
}
