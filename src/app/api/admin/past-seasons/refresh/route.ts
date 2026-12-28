import { NextResponse } from "next/server";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { revalidatePastSeasons } from "@/lib/public-cache";

/** Shows archived seasons as they are in the database now, after edits made in the Neon console. */
export async function POST() {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  revalidatePastSeasons();
  return NextResponse.json({ success: true });
}
