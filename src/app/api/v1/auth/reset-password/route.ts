export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { resetPasswordSchema } from "@/lib/validation/schemas";
import { badRequest, ok, zodDetails } from "@/lib/api/response";
import { ApiError } from "@/lib/api/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { getBearerToken } from "@/lib/auth/session";
import { handleRouteError, parseJson } from "@/lib/auth/route";

export async function POST(request: NextRequest) {
  try {
    const token = getBearerToken(request);
    const body = await parseJson(request);
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest(parsed.error.issues[0]?.message || "Invalid password.", zodDetails(parsed.error));
    }

    const admin = createAdminClient();
    const { data: userData, error: userErr } = await admin.auth.getUser(token);
    if (userErr || !userData?.user) {
      throw new ApiError(401, "UNAUTHORIZED", "This reset link is invalid or has expired. Please request a new one.");
    }

    const { error: updateErr } = await admin.auth.admin.updateUserById(userData.user.id, {
      password: parsed.data.password,
    });
    if (updateErr) {
      console.error("reset-password update error:", updateErr.message);
      throw new ApiError(500, "INTERNAL_ERROR", "Unable to update password.");
    }

    return ok({ message: "Your password has been updated. You can now sign in." });
  } catch (e) {
    return handleRouteError(e);
  }
}
