export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { withAuth, parseJson, handleRouteError } from "@/lib/auth/route";
import { badRequest, created, ok, zodDetails } from "@/lib/api/response";
import { createTicketSchema, ticketListQuerySchema } from "@/lib/validation/schemas";
import { mapTicket, logActivity } from "@/services/tickets";
import { ApiError } from "@/lib/api/errors";

export const GET = withAuth(async (request: NextRequest, ctx) => {
  const sp = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = ticketListQuerySchema.safeParse(sp);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message || "Invalid query.", zodDetails(parsed.error));
  const q = parsed.data;

  // Non-admins cannot filter by other users via assignedTo; employees/agents are scoped anyway.
  if (q.assignedTo && ctx.profile.role !== "Admin") {
    throw new ApiError(403, "FORBIDDEN", "You do not have permission to filter by assignee.");
  }

  let query = ctx.admin
    .from("tickets")
    .select(`
      id, ticket_number, subject, description, category_id, priority, status,
      created_by, assigned_to, created_at, updated_at, resolved_at, closed_at, deleted_at,
      category:categories(id,name,is_active),
      requester:profiles!tickets_created_by_fkey(id,full_name,email,role),
      assignee:profiles!tickets_assigned_to_fkey(id,full_name,email,role)
    `, { count: "exact" })
    .is("deleted_at", null);

  // role scoping
  if (ctx.profile.role === "Employee") query = query.eq("created_by", ctx.profile.id);
  if (ctx.profile.role === "Support Agent") query = query.eq("assigned_to", ctx.profile.id);

  if (q.search) {
    const s = q.search.replace(/[%_]/g, "");
    // search by ticket number if HDP-xxx or numeric, else subject ilike
    const numMatch = s.match(/^(?:HDP-?)?(\d+)$/i);
    if (numMatch) {
      query = query.eq("ticket_number", Number(numMatch[1]));
    } else {
      query = query.ilike("subject", `%${s}%`);
    }
  }
  if (q.status) query = query.eq("status", q.status);
  if (q.priority) query = query.eq("priority", q.priority);
  if (q.categoryId) query = query.eq("category_id", q.categoryId);
  if (q.assignedTo && ctx.profile.role === "Admin") query = query.eq("assigned_to", q.assignedTo);
  if (q.dateFrom) query = query.gte("created_at", q.dateFrom);
  if (q.dateTo) query = query.lte("created_at", q.dateTo);

  const ascending = q.sortOrder === "asc";
  const sortBy = q.sortBy === "priority" || q.sortBy === "status" ? q.sortBy : q.sortBy;
  query = query.order(sortBy, { ascending });

  const from = (q.page - 1) * q.limit;
  const to = from + q.limit - 1;
  query = query.range(from, to);

  const { data, error, count } = await query;
  if (error) {
    console.error("tickets list error", error.message);
    throw new ApiError(500, "INTERNAL_ERROR", "Failed to load tickets.");
  }

  const total = count ?? 0;
  return ok((data || []).map(mapTicket), {
    page: q.page,
    limit: q.limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / q.limit)),
  });
});

export const POST = withAuth(async (request: NextRequest, ctx) => {
  try {
    if (ctx.profile.role === "Support Agent") {
      throw new ApiError(403, "FORBIDDEN", "Support Agents cannot create tickets.");
    }
    const body = await parseJson(request);
    const parsed = createTicketSchema.safeParse(body);
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message || "Invalid request.", zodDetails(parsed.error));
    const { subject, description, category_id, priority } = parsed.data;

    // Validate category exists and is active
    const { data: cat, error: catErr } = await ctx.admin
      .from("categories")
      .select("id, name, is_active")
      .eq("id", category_id)
      .maybeSingle();
    if (catErr) throw new ApiError(500, "INTERNAL_ERROR", "Failed to validate category.");
    if (!cat) return badRequest("Selected category does not exist.");
    if (!cat.is_active) return badRequest("Selected category is inactive. Choose an active category.");

    const { data, error } = await ctx.admin
      .from("tickets")
      .insert({
        subject,
        description,
        category_id,
        priority,
        status: "Open",
        created_by: ctx.profile.id,
        assigned_to: null,
      })
      .select(`
        id, ticket_number, subject, description, category_id, priority, status,
        created_by, assigned_to, created_at, updated_at, resolved_at, closed_at, deleted_at,
        category:categories(id,name,is_active),
        requester:profiles!tickets_created_by_fkey(id,full_name,email,role),
        assignee:profiles!tickets_assigned_to_fkey(id,full_name,email,role)
      `)
      .single();

    if (error || !data) {
      console.error("ticket create error", error?.message);
      throw new ApiError(500, "INTERNAL_ERROR", "Failed to create ticket.");
    }

    await logActivity(ctx, {
      ticketId: data.id,
      action: "ticket_created",
      newValue: { subject, category: cat.name, priority, status: "Open" },
    });

    return created(mapTicket(data));
  } catch (e) {
    return handleRouteError(e);
  }
}, ["Admin", "Employee"]);
