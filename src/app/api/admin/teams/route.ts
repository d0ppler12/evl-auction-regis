import { NextRequest, NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db, teams, teamStandings } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { revalidatePublicData } from "@/lib/public-cache";
import { publishAblyEvent } from "@/lib/ably-server";
import { toPublicLogoUrl } from "@/lib/media-url";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const data = await db.query.teams.findMany({
      orderBy: [asc(teams.created_at)],
      with: {
        players: {
          columns: { id: true, full_name: true, sold_price: true },
        },
      },
    });
    return NextResponse.json(
      data.map((t) => ({
        ...t,
        logo_url: toPublicLogoUrl(t.id, t.logo_url),
      }))
    );
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const body = await request.json();
    const totalPurse = Number(body.total_purse) || 100000;

    const [created] = await db
      .insert(teams)
      .values({
        name: body.name,
        owner_name: body.owner_name || "",
        is_playing_owner: Boolean(body.is_playing_owner),
        total_purse: totalPurse,
        purse_remaining:
          body.purse_remaining !== undefined ? Number(body.purse_remaining) : totalPurse,
        logo_url: body.logo_url || null,
        color_theme: body.color_theme || null,
        group_name: body.group_name || "A",
      })
      .returning();

    if (created) {
      await db
        .insert(teamStandings)
        .values({ team_id: created.id })
        .onConflictDoNothing({ target: teamStandings.team_id });
    }

    revalidatePublicData();
    await publishAblyEvent("evl_auction_sync", "full_sync", { reason: "team_created" });
    return NextResponse.json(created, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
