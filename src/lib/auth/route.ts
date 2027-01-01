import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { ApiError, isApiError } from "@/lib/api/errors";
import { err, zodDetails } from "@/lib/api/response";
import { requireAuth, requireRole, type AuthContext } from "./session";
import type { Role } from "@/lib/constants";

type Handler = (request: NextRequest, ctx: AuthContext) => Promise<NextResponse>;

export function withAuth(handler: Handler, roles?: Role[]) {
  return async (request: NextRequest) => {
    try {
      const ctx = await requireAuth(request);
      if (roles && roles.length > 0) requireRole(ctx, roles);
      return await handler(request, ctx);
    } catch (e) {
      return handleRouteError(e);
    }
  };
}

export function handleRouteError(e: unknown): NextResponse {
  if (isApiError(e)) {
    return err(e.status, e.code, e.message, e.details);
  }
  if (e instanceof ZodError) {
    return err(400, "VALIDATION_ERROR", e.issues[0]?.message || "Invalid request.", zodDetails(e));
  }
  console.error("Unhandled API error:", e instanceof Error ? e.message : e);
  return err(500, "INTERNAL_ERROR", "An unexpected error occurred.");
}

export async function parseJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, "BAD_REQUEST", "Request body must be valid JSON.");
  }
}
