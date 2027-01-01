export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/route";
import { badRequest, zodDetails } from "@/lib/api/response";
import { reportQuerySchema } from "@/lib/validation/schemas";
import { ApiError } from "@/lib/api/errors";
import { toCsv, formatTicketId } from "@/lib/utils";

export const GET = withAuth(async (request: NextRequest, ctx) => {
  const sp = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = reportQuerySchema.safeParse(sp);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message || "Invalid query.", zodDetails(parsed.error));
  const q = parsed.data;

  let query = ctx.admin
    .from("tickets")
    .select(`
      ticket_number, subject, status, priority, created_at, updated_at, resolved_at, closed_at,
      category:categories(name),
      requester:profiles!tickets_created_by_fkey(full_name,email),
      assignee:profiles!tickets_assigned_to_fkey(full_name,email)
    `)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (q.dateFrom) query = query.gte("created_at", q.dateFrom);
  if (q.dateTo) query = query.lte("created_at", q.dateTo);
  if (q.priority) query = query.eq("priority", q.priority);
  if (q.categoryId) query = query.eq("category_id", q.categoryId);
  if (q.assignedTo) query = query.eq("assigned_to", q.assignedTo);

  const { data, error } = await query;
  if (error) {
    console.error("report export error", error.message);
    throw new ApiError(500, "INTERNAL_ERROR", "Failed to export report.");
  }

  const rows = (data || []).map((r: Record<string, unknown>) => ({
    ticket_id: formatTicketId(Number(r.ticket_number)),
    subject: r.subject,
    category: (r.category as { name?: string } | null)?.name || "",
    priority: r.priority,
    status: r.status,
    requester_name: (r.requester as { full_name?: string } | null)?.full_name || "",
    requester_email: (r.requester as { email?: string } | null)?.email || "",
    assigned_agent: (r.assignee as { full_name?: string } | null)?.full_name || "Unassigned",
    assigned_agent_email: (r.assignee as { email?: string } | null)?.email || "",
    created_at: r.created_at,
    updated_at: r.updated_at,
    resolved_at: r.resolved_at || "",
    closed_at: r.closed_at || "",
  }));

  const csv = toCsv(rows, [
    "ticket_id","subject","category","priority","status","requester_name","requester_email","assigned_agent","assigned_agent_email","created_at","updated_at","resolved_at","closed_at"
  ]);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="helpdesk-tickets-report.csv"`,
    },
  });
}, ["Admin"]);
