import { NextResponse } from "next/server";
import type { ApiErrorBody, ApiSuccess } from "@/types";

export function ok<T>(data: T, meta?: Record<string, unknown>, status = 200) {
  const body: ApiSuccess<T> = { success: true, data, ...(meta ? { meta } : {}) };
  return NextResponse.json(body, { status });
}

export function created<T>(data: T, meta?: Record<string, unknown>) {
  return ok(data, meta, 201);
}

export function err(
  status: number,
  code: string,
  message: string,
  details?: unknown[],
) {
  const body: ApiErrorBody = {
    success: false,
    error: { code, message, ...(details ? { details } : {}) },
  };
  return NextResponse.json(body, { status });
}

export function badRequest(message: string, details?: unknown[]) {
  return err(400, "VALIDATION_ERROR", message, details);
}

export function unauthorized(message = "Authentication required.") {
  return err(401, "UNAUTHORIZED", message);
}

export function forbidden(message = "You do not have permission to perform this action.") {
  return err(403, "FORBIDDEN", message);
}

export function notFound(message = "Resource not found.") {
  return err(404, "NOT_FOUND", message);
}

export function conflict(message: string, details?: unknown[]) {
  return err(409, "CONFLICT", message, details);
}

export function serverError(message = "An unexpected error occurred.") {
  return err(500, "INTERNAL_ERROR", message);
}

export function zodDetails(error: { issues: Array<{ path: PropertyKey[]; message: string }> }) {
  return error.issues.map((i) => ({
    path: i.path.map(String).join("."),
    message: i.message,
  }));
}
