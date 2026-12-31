import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, teams } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { revalidatePublicData } from "@/lib/public-cache";
import { getReasonTeamMustStay } from "@/lib/season-teams";
import { publishAblyEvent } from "@/lib/ably-server";

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const body = await request.json();
    const updates: Partial<typeof teams.$inferInsert> = {};

    if ("name" in body) updates.name = body.name;
    if ("owner_name" in body) updates.owner_name = body.owner_name;
    if ("is_playing_owner" in body)
      updates.is_playing_owner = Boolean(body.is_playing_owner);
    if ("total_purse" in body) updates.total_purse = Number(body.total_purse);
    if ("purse_remaining" in body)
      updates.purse_remaining = Number(body.purse_remaining);
    if ("logo_url" in body) updates.logo_url = body.logo_url;
    if ("color_theme" in body) updates.color_theme = body.color_theme;
    if ("group_name" in body) updates.group_name = body.group_name;

    if ("playing_this_season" in body) {
      updates.playing_this_season = Boolean(body.playing_this_season);
      const reason = updates.playing_this_season ? null : await getReasonTeamMustStay(params.id);
      if (reason) return NextResponse.json({ error: reason }, { status: 409 });
    }

    const [updated] = await db
      .update(teams)
      .set(updates)
      .where(eq(teams.id, params.id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 });
    }

    const { logo_url, ...lightTeam } = updated;
    revalidatePublicData();
    if ("playing_this_season" in body) {
      // The list of teams changed, so open auction pages must load it again.
      await publishAblyEvent("evl_auction_sync", "full_sync", { reason: "season_teams" });
    } else {
      await publishAblyEvent("evl_auction_sync", "team_updated", {
        team:
          logo_url && logo_url.startsWith("data:")
            ? lightTeam
            : { ...lightTeam, logo_url },
      });
    }
    return NextResponse.json(updated);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    await db.delete(teams).where(eq(teams.id, params.id));
    revalidatePublicData();
    await publishAblyEvent("evl_auction_sync", "full_sync", {
      reason: "team_deleted",
      teamId: params.id,
    });
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
