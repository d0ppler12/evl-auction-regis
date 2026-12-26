import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, teams } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { isR2Configured, uploadToR2 } from "@/lib/r2";
import { revalidatePublicData } from "@/lib/public-cache";
import { publishAblyEvent } from "@/lib/ably-server";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const contentType = file.type || "image/png";
    const ext = file.name.split(".").pop() || "png";

    let publicUrl: string;
    if (isR2Configured()) {
      publicUrl = await uploadToR2(
        "team-logos",
        `team-${params.id}-${Date.now()}.${ext}`,
        buffer,
        contentType
      );
    } else {
      publicUrl = `data:${contentType};base64,${buffer.toString("base64")}`;
    }

    const [updated] = await db
      .update(teams)
      .set({ logo_url: publicUrl })
      .where(eq(teams.id, params.id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 });
    }

    revalidatePublicData();
    await publishAblyEvent("evl_auction_sync", "full_sync", {
      reason: "team_logo_updated",
      teamId: params.id,
    });
    return NextResponse.json(updated);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
