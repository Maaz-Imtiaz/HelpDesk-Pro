export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { withAuth, parseJson } from "@/lib/auth/route";
import { badRequest, created, ok, zodDetails } from "@/lib/api/response";
import { commentSchema, uuidSchema } from "@/lib/validation/schemas";
import { getTicketOr404 } from "@/services/tickets";
import { ApiError } from "@/lib/api/errors";
import type { Comment } from "@/types";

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
    await getTicketOr404(ctx, id); // enforces visibility
    const { data, error } = await ctx.admin
      .from("comments")
      .select("id,ticket_id,author_id,body,created_at,author:profiles(id,full_name,email,role)")
      .eq("ticket_id", id)
      .order("created_at", { ascending: true });
    if (error) {
      console.error("comments list error", error.message);
      throw new ApiError(500, "INTERNAL_ERROR", "Failed to load comments.");
    }
    return ok((data || []) as unknown as Comment[]);
  })(request);
}

export async function POST(request: NextRequest, context: Ctx) {
  return withAuth(async (req, ctx) => {
    const id = await getId(context.params);
    const { data: rawTicket, error: ticketErr } = await ctx.admin
      .from("tickets")
      .select("id,created_by,assigned_to,status")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle();
    if (ticketErr) throw new ApiError(500, "INTERNAL_ERROR", "Failed to load ticket.");
    if (!rawTicket) throw new ApiError(404, "NOT_FOUND", "Ticket not found.");
    const ticket = rawTicket as { id: string; created_by: string; assigned_to: string | null; status: string };

    // permission checks
    if (ctx.profile.role === "Employee" && ticket.created_by !== ctx.profile.id) {
      throw new ApiError(403, "FORBIDDEN", "You can only comment on your own tickets.");
    }
    if (ticket.status === "Resolved" || ticket.status === "Closed") {
      throw new ApiError(400, "INVALID_STATE", "Comments are not allowed on Resolved or Closed tickets. Reopen the ticket first.");
    }

    const body = await parseJson(req);
    const parsed = commentSchema.safeParse(body);
    if (!parsed.success) return badRequest(parsed.error.issues[0]?.message || "Invalid comment.", zodDetails(parsed.error));

    const { data, error } = await ctx.admin
      .from("comments")
      .insert({
        ticket_id: id,
        author_id: ctx.profile.id,
        body: parsed.data.body,
      })
      .select("id,ticket_id,author_id,body,created_at,author:profiles(id,full_name,email,role)")
      .single();
    if (error || !data) {
      console.error("comment create error", error?.message);
      throw new ApiError(500, "INTERNAL_ERROR", "Failed to add comment.");
    }
    return created(data as unknown as Comment);
  })(request);
}
