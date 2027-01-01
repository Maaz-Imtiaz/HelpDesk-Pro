import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

const REALM = 'Basic realm="HelpDesk Pro API Docs", charset="UTF-8"';

function safeEqual(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a, "utf8").digest();
  const hashB = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(hashA, hashB);
}

function unauthorizedResponse(): NextResponse {
  return new NextResponse("Authentication required.", {
    status: 401,
    headers: {
      "WWW-Authenticate": REALM,
      "Cache-Control": "private, no-store",
    },
  });
}

export function proxy(request: NextRequest): NextResponse {
  const expectedPassword = process.env.API_DOCS_PASSWORD;
  const expectedUser = process.env.API_DOCS_USER || "admin";

  // Fail closed when API_DOCS_PASSWORD is not configured.
  if (!expectedPassword) {
    return new NextResponse(
      "API documentation is protected, but API_DOCS_PASSWORD is not configured.",
      {
        status: 503,
        headers: { "Cache-Control": "private, no-store" },
      }
    );
  }

  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Basic ")) {
    return unauthorizedResponse();
  }

  let decoded = "";
  try {
    decoded = Buffer.from(authHeader.slice(6).trim(), "base64").toString("utf8");
  } catch {
    return unauthorizedResponse();
  }

  const separatorIndex = decoded.indexOf(":");
  if (separatorIndex === -1) {
    return unauthorizedResponse();
  }

  const providedUser = decoded.slice(0, separatorIndex);
  const providedPassword = decoded.slice(separatorIndex + 1);

  const userOk = safeEqual(providedUser, expectedUser);
  const passOk = safeEqual(providedPassword, expectedPassword);

  if (!userOk || !passOk) {
    return unauthorizedResponse();
  }

  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/api-docs", "/api-docs/:path*", "/openapi.yaml"],
};
