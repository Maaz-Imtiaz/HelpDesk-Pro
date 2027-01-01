export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { withAuth, parseJson, handleRouteError } from "@/lib/auth/route";
import { badRequest, ok, zodDetails } from "@/lib/api/response";
import { updateTicketSchema, uuidSchema } from "@/lib/validation/schemas";
import { getTicketOr404, logActivity, mapTicket } from "@/services/tickets";
import { ApiError } from "@/lib/api/errors";

type Ctx = { params: Promise<{ id: string }> };

async function getId(params: Promise<{ id: string }>) {
  const { id } = await params;
  const p = uuidSchema.safeParse(id);
  if (!p.success) throw new ApiError(400, "VALIDATION_ERROR", "Invalid ticket ID.");
  return p.data;
}

export async function GET(request: NextRequest, context: Ctx) {
  return withAuth(async (_req, ctx) => {
    const id = await getId(context.params);
    const ticket = await getTicketOr404(ctx, id);
    return ok(ticket);
  })(request);
}

export async function PATCH(request: NextRequest, context: Ctx) {
  return withAuth(async (req, ctx) => {
    try {
      const id = await getId(context.params);
      const ticket = await getTicketOr404(ctx, id);

      const body = await parseJson(req);
      const parsed = updateTicketSchema.safeParse(body);
      if (!parsed.success) return badRequest(parsed.error.issues[0]?.message || "Invalid request.", zodDetails(parsed.error));
      const updates = parsed.data;

      const role = ctx.profile.role;
      if (role === "Employee") throw new ApiError(403, "FORBIDDEN", "Employees cannot edit tickets after submission.");
      if (role === "Support Agent") {
        if (ticket.assigned_to !== ctx.profile.id) throw new ApiError(403, "FORBIDDEN", "You can only edit tickets assigned to you.");
        if (updates.category_id) throw new ApiError(403, "FORBIDDEN", "Support Agents cannot change ticket category.");
      }

      let categoryName: string | undefined;
      if (updates.category_id) {
        const { data: cat, error: catErr } = await ctx.admin.from("categories").select("id,name,is_active").eq("id", updates.category_id).maybeSingle();
        if (catErr) throw new ApiError(500, "INTERNAL_ERROR", "Failed to validate category.");
        if (!cat) return badRequest("Selected category does not exist.");
        if (!cat.is_active) return badRequest("Selected category is inactive.");
        categoryName = cat.name;
      }

      const patch: Record<string, unknown> = {};
      const oldValue: Record<string, unknown> = {};
      const newValue: Record<string, unknown> = {};
      for (const key of ["description", "priority", "category_id"] as const) {
        if (updates[key] !== undefined && updates[key] !== (ticket as unknown as Record<string, unknown>)[key]) {
          patch[key] = updates[key];
          oldValue[key] = (ticket as unknown as Record<string, unknown>)[key];
          newValue[key] = updates[key];
        }
      }
      if (Object.keys(patch).length === 0) {
        return ok(ticket);
      }
      if (categoryName && newValue.category_id) newValue.category_name = categoryName;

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
        console.error("ticket update error", error?.message);
        throw new ApiError(500, "INTERNAL_ERROR", "Failed to update ticket.");
      }

      await logActivity(ctx, { ticketId: id, action: "ticket_updated", oldValue, newValue });
      return ok(mapTicket(data));
    } catch (e) {
      return handleRouteError(e);
    }
  })(request);
}

export async function DELETE(request: NextRequest, context: Ctx) {
  return withAuth(async (_req, ctx) => {
    const id = await getId(context.params);
    if (ctx.profile.role !== "Admin") throw new ApiError(403, "FORBIDDEN", "Only administrators can delete tickets.");
    const ticket = await getTicketOr404(ctx, id);
    const { error } = await ctx.admin
      .from("tickets")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .is("deleted_at", null);
    if (error) {
      console.error("ticket delete error", error.message);
      throw new ApiError(500, "INTERNAL_ERROR", "Failed to delete ticket.");
    }
    await logActivity(ctx, {
      ticketId: id,
      action: "ticket_deleted",
      oldValue: { status: ticket.status },
      newValue: { deleted_at: new Date().toISOString() },
    });
    return ok({ id, deleted: true });
  })(request);
}
