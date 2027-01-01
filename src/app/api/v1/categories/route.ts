export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { withAuth, parseJson } from "@/lib/auth/route";
import { badRequest, created, ok, zodDetails } from "@/lib/api/response";
import { categoryListQuerySchema, createCategorySchema } from "@/lib/validation/schemas";
import { ApiError } from "@/lib/api/errors";

export const GET = withAuth(async (request: NextRequest, ctx) => {
  const sp = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = categoryListQuerySchema.safeParse(sp);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message || "Invalid query.", zodDetails(parsed.error));
  const q = parsed.data;
  if (typeof q.activeOnly === "string") return badRequest("activeOnly must be true or false.");

  let query = ctx.admin.from("categories").select("id,name,description,is_active,created_by,created_at,updated_at", { count: "exact" });
  if (q.search) {
    const s = q.search.replace(/[%_]/g, "");
    query = query.ilike("name", `%${s}%`);
  }
  if (q.activeOnly === true) query = query.eq("is_active", true);
  query = query.order("name", { ascending: true });
  const from = (q.page - 1) * q.limit;
  const to = from + q.limit - 1;
  query = query.range(from, to);

  const { data, error, count } = await query;
  if (error) {
    console.error("categories list error", error.message);
    throw new ApiError(500, "INTERNAL_ERROR", "Failed to load categories.");
  }
  const total = count ?? 0;
  return ok(data || [], { page: q.page, limit: q.limit, total, totalPages: Math.max(1, Math.ceil(total / q.limit)) });
});

export const POST = withAuth(async (request: NextRequest, ctx) => {
  const body = await parseJson(request);
  const parsed = createCategorySchema.safeParse(body);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message || "Invalid request.", zodDetails(parsed.error));
  const name = parsed.data.name.trim();
  const description = parsed.data.description?.trim() || null;

  // case-insensitive uniqueness check
  const { data: existing } = await ctx.admin.from("categories").select("id,name").ilike("name", name);
  if (existing && existing.some((c: { name: string }) => c.name.toLowerCase() === name.toLowerCase())) {
    throw new ApiError(409, "CONFLICT", "A category with this name already exists.");
  }

  const { data, error } = await ctx.admin
    .from("categories")
    .insert({ name, description, is_active: true, created_by: ctx.profile.id })
    .select("id,name,description,is_active,created_by,created_at,updated_at")
    .single();
  if (error) {
    if (error.message.toLowerCase().includes("duplicate") || error.code === "23505") {
      throw new ApiError(409, "CONFLICT", "A category with this name already exists.");
    }
    console.error("category create error", error.message);
    throw new ApiError(500, "INTERNAL_ERROR", "Failed to create category.");
  }
  return created(data);
}, ["Admin"]);
