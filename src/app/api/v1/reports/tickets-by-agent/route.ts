export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { withAuth } from "@/lib/auth/route";
import { badRequest, ok, zodDetails } from "@/lib/api/response";
import { reportQuerySchema } from "@/lib/validation/schemas";
import { ApiError } from "@/lib/api/errors";

export const GET = withAuth(async (request: NextRequest, ctx) => {
  if (ctx.profile.role !== "Admin") {
    throw new ApiError(403, "FORBIDDEN", "Only administrators can access reports.");
  }
  const sp = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = reportQuerySchema.safeParse(sp);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message || "Invalid query.", zodDetails(parsed.error));
  const q = parsed.data;

  let query = ctx.admin
    .from("tickets")
    .select("id,status,priority,assigned_to,created_at,assignee:profiles!tickets_assigned_to_fkey(id,full_name,email)")
    .is("deleted_at", null);
  if (q.dateFrom) query = query.gte("created_at", q.dateFrom);
  if (q.dateTo) query = query.lte("created_at", q.dateTo);
  if (q.status) query = query.eq("status", q.status);
  if (q.priority) query = query.eq("priority", q.priority);
  if (q.categoryId) query = query.eq("category_id", q.categoryId);

  const { data, error } = await query;
  if (error) {
    console.error("tickets-by-agent error", error.message);
    throw new ApiError(500, "INTERNAL_ERROR", "Failed to load report.");
  }
  type AgentRow = { status: string; assigned_to: string | null; assignee?: { full_name: string } | null };
  const map = new Map<string, { agentId: string | null; agentName: string; total: number; open: number; inProgress: number; resolved: number; closed: number }>();
  for (const r of (data || []) as unknown as AgentRow[]) {
    const key = r.assigned_to || "unassigned";
    const name = r.assignee?.full_name || "Unassigned";
    if (!map.has(key)) map.set(key, { agentId: r.assigned_to, agentName: name, total: 0, open: 0, inProgress: 0, resolved: 0, closed: 0 });
    const item = map.get(key)!;
    item.total += 1;
    if (r.status === "Open") item.open += 1;
    if (r.status === "In Progress") item.inProgress += 1;
    if (r.status === "Resolved") item.resolved += 1;
    if (r.status === "Closed") item.closed += 1;
  }
  const rows = Array.from(map.values()).sort((a, b) => b.total - a.total || a.agentName.localeCompare(b.agentName));
  return ok(rows);
}, ["Admin"]);
