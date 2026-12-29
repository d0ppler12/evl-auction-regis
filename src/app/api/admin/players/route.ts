import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, players } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { CURRENT_SEASON_LABEL, LIGHT_PLAYER_PROJECTION, pickPlayerFields } from "@/lib/player-db";
import { revalidatePublicData } from "@/lib/public-cache";
import { publishAblyEvent } from "@/lib/ably-server";
import { approveUnlessWaiting, fillPlaces, lockPlaces, NEW_ENTRY } from "@/lib/waitlist";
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

    const id = crypto.randomUUID();
    const newPlayer = { ...(row as typeof players.$inferInsert), ...NEW_ENTRY, id };
    // Added players count towards the limit too, so they wait when the season is full.
    const steps = [lockPlaces(), db.insert(players).values(newPlayer), fillPlaces()] as const;
    if (row.status === "approved") await db.batch([...steps, approveUnlessWaiting(id)]);
    else await db.batch([...steps]);
    const [created] = await db
      .select(LIGHT_PLAYER_PROJECTION)
      .from(players)
      .where(eq(players.id, id));

    revalidatePublicData();
    await publishAblyEvent("evl_auction_sync", "full_sync", { reason: "player_created" });
    return NextResponse.json(created, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
