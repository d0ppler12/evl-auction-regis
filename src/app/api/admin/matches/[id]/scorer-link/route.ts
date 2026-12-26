import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { createScorerToken, deleteScorerToken, getScorerToken } from "@/lib/scorer-link";

export const dynamic = "force-dynamic";

type Context = { params: { id: string } };

async function respond(getToken: () => Promise<string | null>) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();
  try {
    return NextResponse.json({ token: await getToken() });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export function GET(_request: NextRequest, { params }: Context) {
  return respond(() => getScorerToken(params.id));
}

export function POST(_request: NextRequest, { params }: Context) {
  return respond(() => createScorerToken(params.id));
}

export function DELETE(_request: NextRequest, { params }: Context) {
  return respond(async () => {
    await deleteScorerToken(params.id);
    return null;
  });
}
