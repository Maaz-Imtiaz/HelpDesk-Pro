export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { withAuth, parseJson } from "@/lib/auth/route";
import { badRequest, ok, zodDetails } from "@/lib/api/response";
import { userStatusSchema, uuidSchema } from "@/lib/validation/schemas";
import { ApiError } from "@/lib/api/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Ctx) {
  return withAuth(async (req, ctx) => {
    const { id } = await context.params;
    const idParsed = uuidSchema.safeParse(id);
    if (!idParsed.success) return badRequest("Invalid user ID.");
    const userId = idParsed.data;

    const body = await parseJson(req);
    const parsed = userStatusSchema.safeParse(body);
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message || "Invalid request.", zodDetails(parsed.error));

    if (userId === ctx.profile.id && parsed.data.is_active === false) {
      throw new ApiError(400, "VALIDATION_ERROR", "You cannot deactivate your own account.");
    }

    const { data: existing, error: exErr } = await ctx.admin
      .from("profiles")
      .select("id, full_name, role, is_active")
      .eq("id", userId)
      .maybeSingle();
    if (exErr) throw new ApiError(500, "INTERNAL_ERROR", "Failed to load user.");
    if (!existing) throw new ApiError(404, "NOT_FOUND", "User not found.");

    const { data, error } = await ctx.admin
      .from("profiles")
      .update({ is_active: parsed.data.is_active })
      .eq("id", userId)
      .select("id,full_name,email,role,is_active,created_at,updated_at")
      .single();
    if (error || !data) {
      console.error("user status update error", error?.message);
      throw new ApiError(500, "INTERNAL_ERROR", "Failed to update user status.");
    }

    // Also disable/enable auth user so tokens can't be refreshed into a working session
    await ctx.admin.auth.admin.updateUserById(userId, { ban_duration: parsed.data.is_active ? "none" : "876000h" });

    return ok(data);
  }, ["Admin"])(request);
}
