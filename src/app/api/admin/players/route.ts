import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, players } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { CURRENT_SEASON_LABEL, LIGHT_PLAYER_PROJECTION, pickPlayerFields } from "@/lib/player-db";
import { revalidatePublicData } from "@/lib/public-cache";
import { publishAblyEvent } from "@/lib/ably-server";
import { sqlPublicPhotoExpr } from "@/lib/media-url";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    const rows = await db.query.players.findMany({
      where: status ? eq(players.status, status) : undefined,
      orderBy: [desc(players.created_at)],
      columns: {
        photo_url: false,
        password: false,
        age: false,
      },
      extras: {
        public_photo_url: sqlPublicPhotoExpr(players.id, players.photo_url).as(
          "public_photo_url"
        ),
      },
      with: {
        team: {
          columns: { id: true, name: true },
        },
      },
    });

    const formatted = rows.map(({ team, public_photo_url, ...rest }) => ({
      ...rest,
      photo_url: public_photo_url,
      teams: team ?? null,
    }));

    return NextResponse.json(formatted);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const body = await request.json();
    const row = pickPlayerFields(body);
    if (!row.full_name) {
      return NextResponse.json({ error: "full_name is required" }, { status: 400 });
    }

    // Without a season the new player would be missing from the auction and the Players page.
    row.confirmed_season ??= CURRENT_SEASON_LABEL;

    const [created] = await db
      .insert(players)
      .values(row as typeof players.$inferInsert)
      .returning(LIGHT_PLAYER_PROJECTION);

    revalidatePublicData();
    await publishAblyEvent("evl_auction_sync", "full_sync", { reason: "player_created" });
    return NextResponse.json(created, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
