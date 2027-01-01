export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { signupSchema } from "@/lib/validation/schemas";
import { badRequest, created, zodDetails } from "@/lib/api/response";
import { ApiError } from "@/lib/api/errors";
import { createAnonServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { handleRouteError, parseJson } from "@/lib/auth/route";
import type { Profile, SessionPayload } from "@/types";

export async function POST(request: NextRequest) {
  try {
    const body = await parseJson(request);
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest(parsed.error.issues[0]?.message || "Invalid request.", zodDetails(parsed.error));
    }

    const { full_name, email, password } = parsed.data;
    const normalizedEmail = email.toLowerCase();
    const admin = createAdminClient();

    const { data: existing } = await admin
      .from("profiles")
      .select("id")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (existing) {
      throw new ApiError(409, "CONFLICT", "An account with this email already exists.");
    }

    // Public signup always assigns the Employee role.
    const { data: createdUser, error: createErr } = await admin.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: { full_name, role: "Employee" },
    });

    if (createErr || !createdUser?.user) {
      const msg = (createErr?.message || "").toLowerCase();
      if (msg.includes("already") || msg.includes("exists") || msg.includes("registered")) {
        throw new ApiError(409, "CONFLICT", "An account with this email already exists.");
      }
      console.error("signup auth create error:", createErr?.message);
      throw new ApiError(500, "INTERNAL_ERROR", "Unable to create account.");
    }

    const userId = createdUser.user.id;
    const { data: profile, error: pErr } = await admin
      .from("profiles")
      .insert({ id: userId, full_name, email: normalizedEmail, role: "Employee", is_active: true })
      .select("id, full_name, email, role, is_active, created_at, updated_at")
      .single();

    if (pErr || !profile) {
      console.error("signup profile insert error:", pErr?.message);
      await admin.auth.admin.deleteUser(userId);
      throw new ApiError(500, "INTERNAL_ERROR", "Unable to create user profile.");
    }

    const anon = createAnonServerClient();
    const { data: signInData, error: signInErr } = await anon.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (signInErr || !signInData.session) {
      return created({ user: profile as Profile, access_token: null, refresh_token: null });
    }

    const payload: SessionPayload = {
      access_token: signInData.session.access_token,
      refresh_token: signInData.session.refresh_token,
      expires_at: signInData.session.expires_at ?? null,
      expires_in: signInData.session.expires_in ?? null,
      token_type: signInData.session.token_type || "bearer",
      user: profile as Profile,
    };

    return created(payload);
  } catch (e) {
    return handleRouteError(e);
  }
}
