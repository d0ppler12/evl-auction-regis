import { NextResponse } from "next/server";
import { loadLastSeasonRecords } from "@/lib/last-season-records";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await loadLastSeasonRecords(), {
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=3600",
      },
    });
  } catch (err) {
    console.error("Last season records error:", err);
    return NextResponse.json({ error: "Could not load last season's records" }, { status: 500 });
  }
}
