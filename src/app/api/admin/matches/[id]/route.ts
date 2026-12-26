import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, matches } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { recalculateStandings } from "@/lib/standings";
import { revalidatePublicData } from "@/lib/public-cache";
import { publishAblyEvent } from "@/lib/ably-server";
import { MatchUpdateError, updateMatch } from "@/lib/update-match";

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const body = await request.json();
    return NextResponse.json(await updateMatch(params.id, body));
  } catch (e: any) {
    const status = e instanceof MatchUpdateError ? e.status : 500;
    return NextResponse.json({ error: e.message }, { status });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const [deleted] = await db
      .delete(matches)
      .where(eq(matches.id, params.id))
      .returning({ status: matches.status, match_type: matches.match_type });

    // Any other match isn't in the points table, and rebuilding it would undo hand corrections.
    if (deleted?.status === "completed" && deleted.match_type !== "knockout") {
      await recalculateStandings();
    }

    revalidatePublicData();
    await publishAblyEvent("evl_fixtures_sync", "match_updated", {
      id: params.id,
      deleted: true,
    });
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
