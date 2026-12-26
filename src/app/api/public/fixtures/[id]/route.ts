import { NextResponse } from "next/server";
import { loadMatch } from "@/lib/match-page";

export const dynamic = "force-dynamic";

/** One match for its page, which asks every few seconds while the match is live. */
export async function GET(_request: Request, { params }: { params: { id: string } }) {
  try {
    const match = await loadMatch(params.id);
    if (!match) return NextResponse.json({ error: "Match not found" }, { status: 404 });

    return NextResponse.json(match, {
      headers: {
        "Cache-Control":
          match.status === "live"
            ? "public, max-age=0, s-maxage=5"
            : "public, max-age=0, s-maxage=15",
      },
    });
  } catch (err) {
    console.error("Match error:", err);
    return NextResponse.json({ error: "Could not load the match" }, { status: 500 });
  }
}
