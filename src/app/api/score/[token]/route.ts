import { NextRequest, NextResponse } from "next/server";
import { loadScorerMatch, updateScorerMatch } from "@/lib/scorer-link";
import { MatchUpdateError } from "@/lib/update-match";

export const dynamic = "force-dynamic";

type Context = { params: { token: string } };

const NO_STORE = { "Cache-Control": "no-store" };

function errorResponse(e: any) {
  if (e instanceof MatchUpdateError) {
    return NextResponse.json({ error: e.message }, { status: e.status, headers: NO_STORE });
  }
  console.error("Scorer link error:", e);
  return NextResponse.json(
    { error: "Something went wrong" },
    { status: 500, headers: NO_STORE }
  );
}

export async function GET(_request: NextRequest, { params }: Context) {
  try {
    return NextResponse.json(await loadScorerMatch(params.token), { headers: NO_STORE });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PUT(request: NextRequest, { params }: Context) {
  try {
    await updateScorerMatch(params.token, await request.json());
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (e) {
    return errorResponse(e);
  }
}
