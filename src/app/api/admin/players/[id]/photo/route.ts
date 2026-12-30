import { NextRequest } from "next/server";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { replacePlayerPhoto } from "@/lib/player-photo";

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();
  return replacePlayerPhoto(req, params.id);
}
