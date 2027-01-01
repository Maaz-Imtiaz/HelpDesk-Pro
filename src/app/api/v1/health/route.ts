export const dynamic = "force-dynamic";

import { ok } from "@/lib/api/response";

export async function GET() {
  return ok({
    status: "ok",
    service: "HelpDesk Pro API",
    version: "v1",
    timestamp: new Date().toISOString(),
  });
}
