import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/auth-utils";

export const dynamic = "force-dynamic";

/** Tells the navbar whether a player is signed in, without querying the database. */
export async function GET() {
  const token = cookies().get("player_token")?.value;
  return NextResponse.json({ signedIn: Boolean(token && verifyToken(token)) });
}
