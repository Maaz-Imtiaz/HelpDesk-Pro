export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { withAuth, parseJson } from "@/lib/auth/route";
import { badRequest, ok, zodDetails } from "@/lib/api/response";
import { assignSchema, uuidSchema } from "@/lib/validation/schemas";
import { getTicketOr404, logActivity, mapTicket } from "@/services/tickets";
import { ApiError } from "@/lib/api/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Ctx) {
  return withAuth(async (req, ctx) => {
    if (ctx.profile.role !== "Admin") throw new ApiError(403, "FORBIDDEN", "Only administrators can assign tickets.");

    const { id: rawId } = await context.params;
    const idParsed = uuidSchema.safeParse(rawId);
    if (!idParsed.success) return badRequest("Invalid ticket ID.");
    const id = idParsed.data;

    const ticket = await getTicketOr404(ctx, id);
    const body = await parseJson(req);
    const parsed = assignSchema.safeParse(body);
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message || "Invalid request.", zodDetails(parsed.error));
    const { assigned_to } = parsed.data;

    let assigneeName: string | null = null;
    if (assigned_to) {
      const { data: assignee, error: aErr } = await ctx.admin
        .from("profiles")
        .select("id, full_name, role, is_active")
        .eq("id", assigned_to)
        .maybeSingle();
      if (aErr) throw new ApiError(500, "INTERNAL_ERROR", "Failed to validate assignee.");
      if (!assignee) return badRequest("Selected assignee does not exist.");
      if (assignee.role !== "Support Agent") return badRequest("Tickets can only be assigned to Support Agents.");
      if (!assignee.is_active) return badRequest("Cannot assign tickets to an inactive Support Agent.");
      assigneeName = assignee.full_name;
    }

    const { data, error } = await ctx.admin
      .from("tickets")
      .update({ assigned_to })
      .eq("id", id)
      .is("deleted_at", null)
      .select(`
        id, ticket_number, subject, description, category_id, priority, status,
        created_by, assigned_to, created_at, updated_at, resolved_at, closed_at, deleted_at,
        category:categories(id,name,is_active),
        requester:profiles!tickets_created_by_fkey(id,full_name,email,role),
        assignee:profiles!tickets_assigned_to_fkey(id,full_name,email,role)
      `)
      .single();
    if (error || !data) {
      console.error("assign error", error?.message);
      throw new ApiError(500, "INTERNAL_ERROR", "Failed to update assignment.");
    }

    const action = !ticket.assigned_to && assigned_to ? "ticket_assigned"
      : ticket.assigned_to && !assigned_to ? "ticket_unassigned"
      : "ticket_reassigned";

    await logActivity(ctx, {
      ticketId: id,
      action,
      oldValue: { assigned_to: ticket.assigned_to, assignee_name: ((ticket.assignee as { full_name?: string } | null)?.full_name ?? null) },
      newValue: { assigned_to, assignee_name: assigneeName },
    });

    return ok(mapTicket(data));
  })(request);
}
