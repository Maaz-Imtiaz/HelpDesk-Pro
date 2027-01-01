export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { withAuth, parseJson } from "@/lib/auth/route";
import { badRequest, ok, zodDetails } from "@/lib/api/response";
import { updateCategorySchema, uuidSchema } from "@/lib/validation/schemas";
import { ApiError } from "@/lib/api/errors";

type Ctx = { params: Promise<{ id: string }> };

async function getId(params: Promise<{ id: string }>) {
  const { id } = await params;
  const p = uuidSchema.safeParse(id);
  if (!p.success) throw new ApiError(400, "VALIDATION_ERROR", "Invalid category ID.");
  return p.data;
}

export async function PATCH(request: NextRequest, context: Ctx) {
  return withAuth(async (req, ctx) => {
    const id = await getId(context.params);
    const body = await parseJson(req);
    const parsed = updateCategorySchema.safeParse(body);
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message || "Invalid request.", zodDetails(parsed.error));

    const { data: existing, error: exErr } = await ctx.admin.from("categories").select("*").eq("id", id).maybeSingle();
    if (exErr) throw new ApiError(500, "INTERNAL_ERROR", "Failed to load category.");
    if (!existing) throw new ApiError(404, "NOT_FOUND", "Category not found.");

    const patch: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) {
      const name = parsed.data.name.trim();
      const { data: dup } = await ctx.admin.from("categories").select("id,name").ilike("name", name);
      if (dup && dup.some((c: { id: string; name: string }) => c.id !== id && c.name.toLowerCase() === name.toLowerCase())) {
        throw new ApiError(409, "CONFLICT", "A category with this name already exists.");
      }
      patch.name = name;
    }
    if (parsed.data.description !== undefined) patch.description = parsed.data.description.trim() || null;
    if (parsed.data.is_active !== undefined) patch.is_active = parsed.data.is_active;
    if (Object.keys(patch).length === 0) return ok(existing);

    const { data, error } = await ctx.admin
      .from("categories")
      .update(patch)
      .eq("id", id)
      .select("id,name,description,is_active,created_by,created_at,updated_at")
      .single();
    if (error) {
      if (error.code === "23505") throw new ApiError(409, "CONFLICT", "A category with this name already exists.");
      console.error("category update error", error.message);
      throw new ApiError(500, "INTERNAL_ERROR", "Failed to update category.");
    }
    return ok(data);
  }, ["Admin"])(request);
}

export async function DELETE(request: NextRequest, context: Ctx) {
  return withAuth(async (_req, ctx) => {
    const id = await getId(context.params);
    const { data: existing, error: exErr } = await ctx.admin.from("categories").select("id,name,is_active").eq("id", id).maybeSingle();
    if (exErr) throw new ApiError(500, "INTERNAL_ERROR", "Failed to load category.");
    if (!existing) throw new ApiError(404, "NOT_FOUND", "Category not found.");

    const { data, error } = await ctx.admin
      .from("categories")
      .update({ is_active: false })
      .eq("id", id)
      .select("id,name,description,is_active,created_by,created_at,updated_at")
      .single();
    if (error) {
      console.error("category deactivate error", error.message);
      throw new ApiError(500, "INTERNAL_ERROR", "Failed to deactivate category.");
    }
    return ok(data);
  }, ["Admin"])(request);
}
