import { NextResponse } from "next/server";
import { loadFixtures } from "@/lib/fixtures";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await loadFixtures(), {
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=15, stale-while-revalidate=60",
      },
    });
  } catch (err: any) {
    console.error("Public fixtures error:", err);
    return NextResponse.json([], { status: 500 });
  }
}
