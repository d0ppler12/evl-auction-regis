import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, pushSubscriptions } from "@/db";
import { getVapidPublicKey, isPushServiceUrl } from "@/lib/push";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const PUSH_KEY = /^[\w-]{16,200}=*$/;

export async function GET() {
  return NextResponse.json(
    { publicKey: getVapidPublicKey() },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=300" } }
  );
}

export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const { endpoint, keys } = body?.subscription ?? {};
  const teamId = body?.team_id ?? null;
  const isValid =
    isPushServiceUrl(endpoint) &&
    PUSH_KEY.test(keys?.p256dh) &&
    PUSH_KEY.test(keys?.auth) &&
    (teamId === null || UUID.test(teamId)) &&
    typeof body.match_alerts === "boolean" &&
    typeof body.sold_alerts === "boolean";
  if (!isValid) return NextResponse.json({ error: "Invalid alert settings" }, { status: 400 });

  const settings = {
    p256dh: keys.p256dh as string,
    auth: keys.auth as string,
    team_id: teamId as string | null,
    match_alerts: body.match_alerts as boolean,
    sold_alerts: body.sold_alerts as boolean,
  };
  try {
    await db
      .insert(pushSubscriptions)
      .values({ endpoint, ...settings })
      .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: settings });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Alert sign-up error:", err);
    return NextResponse.json({ error: "Failed to save alerts" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!isPushServiceUrl(body?.endpoint)) {
    return NextResponse.json({ error: "Invalid endpoint" }, { status: 400 });
  }
  try {
    await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, body.endpoint));
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Alert removal error:", err);
    return NextResponse.json({ error: "Failed to turn off alerts" }, { status: 500 });
  }
}
