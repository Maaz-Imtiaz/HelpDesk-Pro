export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { withAuth } from "@/lib/auth/route";
import { ok } from "@/lib/api/response";

export const GET = withAuth(async (_request: NextRequest, ctx) => {
  return ok(ctx.profile);
});
