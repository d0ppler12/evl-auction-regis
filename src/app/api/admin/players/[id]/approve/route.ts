import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { leagueSettings, players } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { updatePlayerById } from "@/lib/player-db";
import { revalidatePublicData } from "@/lib/public-cache";
import { publishAblyEvent } from "@/lib/ably-server";

export async function PATCH(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const data = await updatePlayerById(params.id, {
      status: "approved",
      // Approving someone who isn't registered enters them for the current season.
      confirmed_season: sql`coalesce(${players.confirmed_season}, (select ${leagueSettings.current_season_label} from ${leagueSettings} where ${leagueSettings.id} = 1))`,
    });
    revalidatePublicData();
    await publishAblyEvent("evl_auction_sync", "full_sync", { reason: "player_approved" });
    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export const POST = PATCH;
