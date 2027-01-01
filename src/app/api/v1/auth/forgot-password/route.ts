export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { forgotPasswordSchema } from "@/lib/validation/schemas";
import { badRequest, ok, zodDetails } from "@/lib/api/response";
import { createAnonServerClient } from "@/lib/supabase/server";
import { handleRouteError, parseJson } from "@/lib/auth/route";

export async function POST(request: NextRequest) {
  try {
    const body = await parseJson(request);
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest(parsed.error.issues[0]?.message || "Enter a valid email address.", zodDetails(parsed.error));
    }

    const email = parsed.data.email.toLowerCase();
    const redirectTo = `${request.nextUrl.origin}/reset-password`;

    const anon = createAnonServerClient();
    const { error } = await anon.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) {
      console.error("forgot-password error:", error.message);
    }

    // Generic message to prevent user enumeration.
    return ok({
      message: "If an account exists for that email, we have sent a password reset link.",
    });
  } catch (e) {
    return handleRouteError(e);
  }
}
