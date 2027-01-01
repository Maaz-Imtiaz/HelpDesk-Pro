import { NextRequest } from "next/server";
import { createUserClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ApiError } from "@/lib/api/errors";
import type { Profile } from "@/types";
import type { Role } from "@/lib/constants";

export interface AuthContext {
  token: string;
  userId: string;
  profile: Profile;
  db: ReturnType<typeof createUserClient>; // RLS-scoped
  admin: ReturnType<typeof createAdminClient>; // service role for privileged ops
}

export function getBearerToken(request: NextRequest): string {
  const auth = request.headers.get("authorization") || request.headers.get("Authorization");
  if (!auth) throw new ApiError(401, "UNAUTHORIZED", "Authentication required.");
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m || !m[1]) throw new ApiError(401, "UNAUTHORIZED", "Invalid authorization header.");
  return m[1].trim();
}

export async function requireAuth(request: NextRequest): Promise<AuthContext> {
  const token = getBearerToken(request);
  const admin = createAdminClient();

  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user) {
    throw new ApiError(401, "UNAUTHORIZED", "Invalid or expired session. Please sign in again.");
  }

  const userId = userData.user.id;
  const { data: profile, error: pErr } = await admin
    .from("profiles")
    .select("id, full_name, email, role, is_active, created_at, updated_at")
    .eq("id", userId)
    .maybeSingle();

  if (pErr) {
    console.error("Profile lookup error:", pErr.message);
    throw new ApiError(500, "INTERNAL_ERROR", "Unable to load user profile.");
  }
  if (!profile) {
    throw new ApiError(401, "UNAUTHORIZED", "User profile not found. Contact an administrator.");
  }
  if (!profile.is_active) {
    throw new ApiError(403, "FORBIDDEN", "Your account is inactive. Contact an administrator.");
  }

  const db = createUserClient(token);
  return { token, userId, profile: profile as Profile, db, admin };
}

export function requireRole(ctx: AuthContext, roles: Role[]) {
  if (!roles.includes(ctx.profile.role)) {
    throw new ApiError(403, "FORBIDDEN", "You do not have permission to perform this action.");
  }
}

export function assertRole(profile: Profile, roles: Role[]) {
  if (!roles.includes(profile.role)) {
    throw new ApiError(403, "FORBIDDEN", "You do not have permission to perform this action.");
  }
}
