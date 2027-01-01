export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { withAuth } from "@/lib/auth/route";
import { ok } from "@/lib/api/response";
import { ApiError } from "@/lib/api/errors";
import { mapTicket } from "@/services/tickets";

export const GET = withAuth(async (_request: NextRequest, ctx) => {
  const role = ctx.profile.role;
  const userId = ctx.profile.id;

  let base = ctx.admin
    .from("tickets")
    .select("id,ticket_number,subject,description,category_id,priority,status,created_by,assigned_to,created_at,updated_at,resolved_at,closed_at,deleted_at,category:categories(id,name,is_active),requester:profiles!tickets_created_by_fkey(id,full_name,email,role),assignee:profiles!tickets_assigned_to_fkey(id,full_name,email,role)")
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });

  if (role === "Employee") base = base.eq("created_by", userId);
  if (role === "Support Agent") base = base.eq("assigned_to", userId);

  const { data, error } = await base;
  if (error) {
    console.error("dashboard summary error", error.message);
    throw new ApiError(500, "INTERNAL_ERROR", "Failed to load dashboard data.");
  }
  const tickets = (data || []).map(mapTicket);

  const byStatus = { Open: 0, "In Progress": 0, Resolved: 0, Closed: 0 } as Record<string, number>;
  const byPriority = { Low: 0, Medium: 0, High: 0, Critical: 0 } as Record<string, number>;
  for (const t of tickets) {
    byStatus[t.status] = (byStatus[t.status] || 0) + 1;
    byPriority[t.priority] = (byPriority[t.priority] || 0) + 1;
  }

  const total = tickets.length;
  const activeTotal = tickets.filter((t) => t.status !== "Closed").length;

  const recent = tickets.slice(0, 8);

  if (role === "Admin") {
    return ok({
      role,
      cards: {
        totalActive: activeTotal,
        open: byStatus["Open"] || 0,
        inProgress: byStatus["In Progress"] || 0,
        resolved: byStatus["Resolved"] || 0,
        critical: byPriority["Critical"] || 0,
      },
      charts: {
        byStatus: Object.entries(byStatus).map(([name, value]) => ({ name, value })),
        byPriority: Object.entries(byPriority).map(([name, value]) => ({ name, value })),
      },
      recentTickets: recent,
    });
  }

  if (role === "Support Agent") {
    return ok({
      role,
      cards: {
        assignedTotal: total,
        assignedOpen: byStatus["Open"] || 0,
        assignedInProgress: byStatus["In Progress"] || 0,
        assignedResolved: byStatus["Resolved"] || 0,
      },
      charts: {
        byStatus: Object.entries(byStatus).map(([name, value]) => ({ name, value })),
        byPriority: Object.entries(byPriority).map(([name, value]) => ({ name, value })),
      },
      recentTickets: recent,
    });
  }

  // Employee
  return ok({
    role,
    cards: {
      myTotal: total,
      myOpen: byStatus["Open"] || 0,
      myInProgress: byStatus["In Progress"] || 0,
      myResolvedClosed: (byStatus["Resolved"] || 0) + (byStatus["Closed"] || 0),
    },
    charts: {
      byStatus: Object.entries(byStatus).map(([name, value]) => ({ name, value })),
      byPriority: Object.entries(byPriority).map(([name, value]) => ({ name, value })),
    },
    recentTickets: recent,
  });
});
