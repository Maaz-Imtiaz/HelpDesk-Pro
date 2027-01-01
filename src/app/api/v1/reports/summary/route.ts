export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { withAuth } from "@/lib/auth/route";
import { badRequest, ok, zodDetails } from "@/lib/api/response";
import { reportQuerySchema } from "@/lib/validation/schemas";
import { ApiError } from "@/lib/api/errors";
import { z } from "zod";

interface FilterableQuery {
  is(column: string, value: null): FilterableQuery;
  gte(column: string, value: string): FilterableQuery;
  lte(column: string, value: string): FilterableQuery;
  eq(column: string, value: string): FilterableQuery;
}

function applyFilters(query: FilterableQuery, q: z.infer<typeof reportQuerySchema>): FilterableQuery {
  let next = query.is("deleted_at", null);
  if (q.dateFrom) next = next.gte("created_at", q.dateFrom);
  if (q.dateTo) next = next.lte("created_at", q.dateTo);
  if (q.status) next = next.eq("status", q.status);
  if (q.priority) next = next.eq("priority", q.priority);
  if (q.categoryId) next = next.eq("category_id", q.categoryId);
  if (q.assignedTo) next = next.eq("assigned_to", q.assignedTo);
  return next;
}

export const GET = withAuth(async (request: NextRequest, ctx) => {
  const sp = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = reportQuerySchema.safeParse(sp);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message || "Invalid query.", zodDetails(parsed.error));
  const q = parsed.data;

  const query = ctx.admin
    .from("tickets")
    .select("id,status,priority,category_id,assigned_to,created_at,category:categories(name),assignee:profiles!tickets_assigned_to_fkey(full_name)");
  const { data, error } = await applyFilters(query as unknown as FilterableQuery, q) as unknown as { data: unknown[] | null; error: { message: string } | null };
  if (error) {
    console.error("report summary error", error.message);
    throw new ApiError(500, "INTERNAL_ERROR", "Failed to load report.");
  }
  const rows = data || [];
  const byStatus: Record<string, number> = {};
  const byPriority: Record<string, number> = {};
  const byCategory: Record<string, number> = {};
  const byAgent: Record<string, number> = {};
  for (const r of rows as unknown as ReportRow[]) {
    byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    byPriority[r.priority] = (byPriority[r.priority] || 0) + 1;
    const cat = r.category?.name || "Uncategorized";
    byCategory[cat] = (byCategory[cat] || 0) + 1;
    const agent = r.assignee?.full_name || "Unassigned";
    byAgent[agent] = (byAgent[agent] || 0) + 1;
  }
  type ReportRow = { status: string; priority: string; category?: { name: string } | null; assignee?: { full_name: string } | null };
  const toList = (obj: Record<string, number>) => Object.entries(obj).map(([name, value]) => ({ name, value })).sort((a,b)=>b.value-a.value || a.name.localeCompare(b.name));

  return ok({
    total: rows.length,
    byStatus: toList(byStatus),
    byPriority: toList(byPriority),
    byCategory: toList(byCategory),
    byAgent: toList(byAgent),
    filters: q,
  });
}, ["Admin"]);
