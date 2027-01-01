export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { loginSchema } from "@/lib/validation/schemas";
import { badRequest, ok, zodDetails } from "@/lib/api/response";
import { createAnonServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { handleRouteError, parseJson } from "@/lib/auth/route";
import type { Profile, SessionPayload } from "@/types";

export async function POST(request: NextRequest) {
  try {
    const body = await parseJson(request);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest(parsed.error.issues[0]?.message || "Invalid credentials.", zodDetails(parsed.error));
    }
    const { email, password } = parsed.data;

    const anon = createAnonServerClient();
    const { data, error } = await anon.auth.signInWithPassword({ email, password });
    // Generic message to avoid user enumeration
    if (error || !data.session || !data.user) {
      return badRequest("Invalid email or password.");
    }

    const admin = createAdminClient();
    const { data: profile, error: pErr } = await admin
      .from("profiles")
      .select("id, full_name, email, role, is_active, created_at, updated_at")
      .eq("id", data.user.id)
      .maybeSingle();

    if (pErr || !profile) {
      // Don't reveal details; also sign out the session best-effort
      await anon.auth.signOut();
      return badRequest("Invalid email or password.");
    }
    if (!profile.is_active) {
      await anon.auth.signOut();
      // Non-enumerating but clear for legitimate disabled user who knows creds:
      return badRequest("Your account is inactive. Contact an administrator.");
    }

    const payload: SessionPayload = {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at ?? null,
      expires_in: data.session.expires_in ?? null,
      token_type: data.session.token_type || "bearer",
      user: profile as Profile,
    };

    return ok(payload);
  } catch (e) {
    return handleRouteError(e);
  }
}
