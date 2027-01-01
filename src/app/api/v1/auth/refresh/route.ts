export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { z } from "zod";
import { badRequest, ok, unauthorized } from "@/lib/api/response";
import { createAnonServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { handleRouteError, parseJson } from "@/lib/auth/route";
import type { Profile, SessionPayload } from "@/types";

const refreshSchema = z.object({ refresh_token: z.string().min(1) });

export async function POST(request: NextRequest) {
  try {
    const body = await parseJson(request);
    const parsed = refreshSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest(parsed.error.issues[0]?.message || "Invalid refresh token.", parsed.error.issues.map((i) => ({ path: i.path.map(String), message: i.message })));
    }

    const anon = createAnonServerClient();
    const { data, error } = await anon.auth.refreshSession({ refresh_token: parsed.data.refresh_token });
    if (error || !data.session || !data.user) return unauthorized("Session expired. Please sign in again.");

    const admin = createAdminClient();
    const { data: profile, error: pErr } = await admin
      .from("profiles")
      .select("id, full_name, email, role, is_active, created_at, updated_at")
      .eq("id", data.user.id)
      .maybeSingle();

    if (pErr || !profile || !profile.is_active) {
      await anon.auth.signOut();
      return unauthorized("Account is inactive or unavailable. Please sign in again.");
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
