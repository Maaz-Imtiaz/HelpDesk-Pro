export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { withAuth, parseJson } from "@/lib/auth/route";
import { badRequest, ok, zodDetails } from "@/lib/api/response";
import { statusChangeSchema, uuidSchema } from "@/lib/validation/schemas";
import { getTicketOr404, logActivity, mapTicket, assertValidTransition } from "@/services/tickets";
import { ApiError } from "@/lib/api/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Ctx) {
  return withAuth(async (req, ctx) => {
    const { id: rawId } = await context.params;
    const idParsed = uuidSchema.safeParse(rawId);
    if (!idParsed.success) return badRequest("Invalid ticket ID.");
    const id = idParsed.data;

    const ticket = await getTicketOr404(ctx, id);
    if (ctx.profile.role === "Support Agent" && ticket.assigned_to !== ctx.profile.id) {
      throw new ApiError(403, "FORBIDDEN", "You can only change status on tickets assigned to you.");
    }

    const body = await parseJson(req);
    const parsed = statusChangeSchema.safeParse(body);
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message || "Invalid status.", zodDetails(parsed.error));
    const nextStatus = parsed.data.status;

    if (nextStatus === ticket.status) return ok(ticket);
    assertValidTransition(ticket.status, nextStatus);

    const patch: Record<string, unknown> = { status: nextStatus };
    const now = new Date().toISOString();
    if (nextStatus === "Resolved") {
      patch.resolved_at = now;
      patch.closed_at = null;
    } else if (nextStatus === "Closed") {
      patch.closed_at = now;
      if (!ticket.resolved_at) patch.resolved_at = now;
    } else if (nextStatus === "In Progress") {
      // reopen: clear resolved/closed
      patch.resolved_at = null;
      patch.closed_at = null;
    } else if (nextStatus === "Open") {
      patch.resolved_at = null;
      patch.closed_at = null;
    }

    const { data, error } = await ctx.admin
      .from("tickets")
      .update(patch)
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
      console.error("status update error", error?.message);
      throw new ApiError(500, "INTERNAL_ERROR", "Failed to update ticket status.");
    }

    await logActivity(ctx, {
      ticketId: id,
      action: ticket.status === "Resolved" || ticket.status === "Closed" ? (nextStatus === "In Progress" ? "ticket_reopened" : "ticket_status_changed") : "ticket_status_changed",
      oldValue: { status: ticket.status },
      newValue: { status: nextStatus },
    });

    return ok(mapTicket(data));
  })(request);
}
