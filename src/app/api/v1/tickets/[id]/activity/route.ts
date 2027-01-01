export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { withAuth } from "@/lib/auth/route";
import { ok } from "@/lib/api/response";
import { uuidSchema } from "@/lib/validation/schemas";
import { getTicketOr404 } from "@/services/tickets";
import { ApiError } from "@/lib/api/errors";
import type { ActivityLog } from "@/types";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: Ctx) {
  return withAuth(async (_req, ctx) => {
    const { id } = await context.params;
    const p = uuidSchema.safeParse(id);
    if (!p.success) throw new ApiError(400, "VALIDATION_ERROR", "Invalid ticket ID.");
    await getTicketOr404(ctx, p.data);
    const { data, error } = await ctx.admin
      .from("activity_logs")
      .select("id,ticket_id,actor_id,action,old_value,new_value,created_at,actor:profiles(id,full_name,email,role)")
      .eq("ticket_id", p.data)
      .order("created_at", { ascending: true });
    if (error) {
      console.error("activity list error", error.message);
      throw new ApiError(500, "INTERNAL_ERROR", "Failed to load activity.");
    }
    return ok((data || []) as unknown as ActivityLog[]);
  })(request);
}
