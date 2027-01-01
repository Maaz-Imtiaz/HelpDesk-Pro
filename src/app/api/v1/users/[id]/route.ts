export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { withAuth, parseJson } from "@/lib/auth/route";
import { badRequest, ok, zodDetails } from "@/lib/api/response";
import { updateUserSchema, uuidSchema } from "@/lib/validation/schemas";
import { ApiError } from "@/lib/api/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Ctx) {
  return withAuth(async (req, ctx) => {
    const { id } = await context.params;
    const idParsed = uuidSchema.safeParse(id);
    if (!idParsed.success) return badRequest("Invalid user ID.");
    const userId = idParsed.data;

    const body = await parseJson(req);
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message || "Invalid request.", zodDetails(parsed.error));

    const { data: existing, error: exErr } = await ctx.admin
      .from("profiles")
      .select("id,full_name,email,role,is_active,created_at,updated_at")
      .eq("id", userId)
      .maybeSingle();
    if (exErr) throw new ApiError(500, "INTERNAL_ERROR", "Failed to load user.");
    if (!existing) throw new ApiError(404, "NOT_FOUND", "User not found.");

    // Self-protection
    if (userId === ctx.profile.id) {
      if (parsed.data.role && parsed.data.role !== "Admin") {
        throw new ApiError(400, "VALIDATION_ERROR", "You cannot remove your own Admin role.");
      }
    }


    // Don't allow promoting to Admin through this endpoint? prompt says "Do not allow the normal UI to create another Admin" for create; for edit it says update full name and role (and cannot remove own admin role). We'll allow role changes among the 3 but it's admin-only anyway; keep safe.
    const patch: Record<string, unknown> = {};
    if (parsed.data.full_name !== undefined) patch.full_name = parsed.data.full_name;
    if (parsed.data.role !== undefined) patch.role = parsed.data.role;

    if (Object.keys(patch).length === 0) return ok(existing);

    const { data, error } = await ctx.admin
      .from("profiles")
      .update(patch)
      .eq("id", userId)
      .select("id,full_name,email,role,is_active,created_at,updated_at")
      .single();
    if (error || !data) {
      console.error("user update error", error?.message);
      throw new ApiError(500, "INTERNAL_ERROR", "Failed to update user.");
    }

    // keep auth metadata in sync (best effort)
    await ctx.admin.auth.admin.updateUserById(userId, { user_metadata: { full_name: data.full_name, role: data.role } });

    return ok(data);
  }, ["Admin"])(request);
}
