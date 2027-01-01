import { ApiError } from "@/lib/api/errors";
import type { AuthContext } from "@/lib/auth/session";
import { formatTicketId } from "@/lib/utils";
import type { Ticket, TicketPriority, TicketStatus } from "@/types";
import { STATUS_TRANSITIONS } from "@/lib/constants";

const TICKET_SELECT = `
  id, ticket_number, subject, description, category_id, priority, status,
  created_by, assigned_to, created_at, updated_at, resolved_at, closed_at, deleted_at,
  category:categories(id,name,is_active),
  requester:profiles!tickets_created_by_fkey(id,full_name,email,role),
  assignee:profiles!tickets_assigned_to_fkey(id,full_name,email,role)
`;

export function mapTicket(row: unknown): Ticket {
  const r = row as Omit<Ticket, "display_id">;
  return {
    ...r,
    display_id: formatTicketId(Number(r.ticket_number)),
  };
}

export async function getTicketOr404(ctx: AuthContext, id: string): Promise<Ticket> {
  // Use admin for lookup then enforce scope manually to return 404 for out-of-scope (no info leak)
  const { data, error } = await ctx.admin
    .from("tickets")
    .select(TICKET_SELECT)
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) {
    console.error("getTicket error", error.message);
    throw new ApiError(500, "INTERNAL_ERROR", "Failed to load ticket.");
  }
  if (!data) throw new ApiError(404, "NOT_FOUND", "Ticket not found.");
  const ticket = mapTicket(data);
  const role = ctx.profile.role;
  if (role === "Employee" && ticket.created_by !== ctx.profile.id) {
    throw new ApiError(404, "NOT_FOUND", "Ticket not found.");
  }
  if (role === "Support Agent" && ticket.assigned_to !== ctx.profile.id) {
    throw new ApiError(404, "NOT_FOUND", "Ticket not found.");
  }
  return ticket;
}

export async function logActivity(
  ctx: AuthContext,
  args: { ticketId: string; action: string; oldValue?: Record<string, unknown> | null; newValue?: Record<string, unknown> | null },
) {
  const { error } = await ctx.admin.from("activity_logs").insert({
    ticket_id: args.ticketId,
    actor_id: ctx.profile.id,
    action: args.action,
    old_value: args.oldValue ?? null,
    new_value: args.newValue ?? null,
  });
  if (error) {
    console.error("activity log error", error.message);
    // don't fail the main action if log insert fails? better fail to preserve auditability
    throw new ApiError(500, "INTERNAL_ERROR", "Failed to record activity.");
  }
}

export function assertCanMutateTicket(ctx: AuthContext, ticket: Ticket) {
  const role = ctx.profile.role;
  if (role === "Admin") return;
  if (role === "Support Agent") {
    if (ticket.assigned_to !== ctx.profile.id) {
      throw new ApiError(403, "FORBIDDEN", "You can only modify tickets assigned to you.");
    }
    return;
  }
  throw new ApiError(403, "FORBIDDEN", "You do not have permission to modify this ticket.");
}

export function assertValidTransition(from: TicketStatus, to: TicketStatus) {
  const allowed = STATUS_TRANSITIONS[from] || [];
  if (!allowed.includes(to)) {
    throw new ApiError(400, "INVALID_TRANSITION", `Cannot change status from ${from} to ${to}.`);
  }
}

export function validatePriority(p: string): p is TicketPriority {
  return ["Low", "Medium", "High", "Critical"].includes(p);
}
