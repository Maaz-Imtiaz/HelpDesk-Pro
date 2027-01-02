export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { forgotPasswordSchema } from "@/lib/validation/schemas";
import { badRequest, ok, zodDetails } from "@/lib/api/response";
import { ApiError } from "@/lib/api/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { handleRouteError, parseJson } from "@/lib/auth/route";

export async function POST(request: NextRequest) {
  try {
    const body = await parseJson(request);
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest(parsed.error.issues[0]?.message || "Invalid request.", zodDetails(parsed.error));
    }

    const email = parsed.data.email.toLowerCase();
    const admin = createAdminClient();

    const { data: profile, error: pErr } = await admin
      .from("profiles")
      .select("id, is_active")
      .eq("email", email)
      .maybeSingle();

    if (pErr) {
      console.error("forgot-password profile lookup error:", pErr.message);
      throw new ApiError(500, "INTERNAL_ERROR", "Unable to reset password.");
    }
    if (!profile) {
      throw new ApiError(404, "NOT_FOUND", "No account found for this email.");
    }
    if (!profile.is_active) {
      throw new ApiError(403, "FORBIDDEN", "This account is inactive. Contact an administrator.");
    }

    const { error: updateErr } = await admin.auth.admin.updateUserById(profile.id, {
      password: parsed.data.password,
    });
    if (updateErr) {
      console.error("forgot-password update error:", updateErr.message);
      throw new ApiError(500, "INTERNAL_ERROR", "Unable to reset password.");
    }

    return ok({ message: "Your password has been updated. You can now sign in." });
  } catch (e) {
    return handleRouteError(e);
  }
}
