export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { withAuth, parseJson } from "@/lib/auth/route";
import { badRequest, created, ok, zodDetails } from "@/lib/api/response";
import { createUserSchema, userListQuerySchema } from "@/lib/validation/schemas";
import { ApiError } from "@/lib/api/errors";

export const GET = withAuth(async (request: NextRequest, ctx) => {
  const sp = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = userListQuerySchema.safeParse(sp);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message || "Invalid query.", zodDetails(parsed.error));
  const q = parsed.data;

  let query = ctx.admin
    .from("profiles")
    .select("id,full_name,email,role,is_active,created_at,updated_at", { count: "exact" });

  if (q.search) {
    const s = q.search.replace(/[%_]/g, "");
    query = query.or(`full_name.ilike.%${s}%,email.ilike.%${s}%`);
  }
  if (q.role) query = query.eq("role", q.role);
  if (typeof q.isActive === "string") return badRequest("isActive must be true or false.");

  query = query.order("created_at", { ascending: false });
  const from = (q.page - 1) * q.limit;
  const to = from + q.limit - 1;
  query = query.range(from, to);

  const { data, error, count } = await query;
  if (error) {
    console.error("users list error", error.message);
    throw new ApiError(500, "INTERNAL_ERROR", "Failed to load users.");
  }
  const total = count ?? 0;
  return ok(data || [], { page: q.page, limit: q.limit, total, totalPages: Math.max(1, Math.ceil(total / q.limit)) });
}, ["Admin"]);

export const POST = withAuth(async (request: NextRequest, ctx) => {
  const body = await parseJson(request);
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message || "Invalid request.", zodDetails(parsed.error));
  const { full_name, email, role, password } = parsed.data;

  // Check duplicate email in profiles
  const { data: existing } = await ctx.admin.from("profiles").select("id").eq("email", email).maybeSingle();
  if (existing) return badRequest("A user with this email already exists.");

  // Create auth user
  const { data: createdUser, error: createErr } = await ctx.admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name, role },
  });
  if (createErr || !createdUser?.user) {
    const msg = (createErr?.message || "").toLowerCase();
    if (msg.includes("already") || msg.includes("exists")) {
      throw new ApiError(409, "CONFLICT", "A user with this email already exists.");
    }
    console.error("create auth user error", createErr?.message);
    throw new ApiError(500, "INTERNAL_ERROR", "Failed to create user account.");
  }

  const userId = createdUser.user.id;
  const { data: profile, error: pErr } = await ctx.admin
    .from("profiles")
    .insert({ id: userId, full_name, email, role, is_active: true })
    .select("id,full_name,email,role,is_active,created_at,updated_at")
    .single();

  if (pErr || !profile) {
    console.error("profile insert error after auth create", pErr?.message);
    // cleanup orphaned auth user
    await ctx.admin.auth.admin.deleteUser(userId);
    throw new ApiError(500, "INTERNAL_ERROR", "Failed to create user profile.");
  }

  return created(profile);
}, ["Admin"]);
