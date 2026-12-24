import { NextRequest, NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db, matches } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { revalidatePublicData } from "@/lib/public-cache";
import { publishAblyEvent } from "@/lib/ably-server";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isAdminAuthenticated()) return unauthorizedResponse();

  try {
    const data = await db.query.matches.findMany({
      orderBy: [asc(matches.match_date), asc(matches.match_time)],
      with: {
        team_a: {
          columns: { id: true, name: true, logo_url: true, color_theme: true },
        },
        team_b: {
          columns: { id: true, name: true, logo_url: true, color_theme: true },
        },
      },
    });
    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAdminAuthenticated()) return unauthorizedResponse();

  try {
    const body = await request.json();
    const [created] = await db
      .insert(matches)
      .values({
        team_a_id: body.team_a_id,
        team_b_id: body.team_b_id,
        match_date: body.match_date || null,
        match_time: body.match_time || null,
        venue: body.venue || "Eternia Arena",
        status: body.status || "scheduled",
        match_type: body.match_type || "league",
        bracket_round: body.bracket_round || null,
      })
      .returning();

    revalidatePublicData();
    await publishAblyEvent("evl_fixtures_sync", "match_updated", { id: created.id });
    return NextResponse.json(created, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
