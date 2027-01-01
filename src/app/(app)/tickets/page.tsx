"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/shared/AuthProvider";
import { apiFetch, apiFetchMeta } from "@/lib/api/client";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate } from "@/lib/utils";
import type { Category, Ticket, Profile } from "@/types";
import { Plus, Search, X } from "lucide-react";

type Meta = { page: number; limit: number; total: number; totalPages: number };

export default function TicketsPage() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [meta, setMeta] = useState<Meta>({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [agents, setAgents] = useState<Profile[]>([]);

  // filters
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortOrder, setSortOrder] = useState("desc");
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (status) params.set("status", status);
      if (priority) params.set("priority", priority);
      if (categoryId) params.set("categoryId", categoryId);
      if (assignedTo) params.set("assignedTo", assignedTo);
      if (dateFrom) params.set("dateFrom", new Date(dateFrom).toISOString());
      if (dateTo) { params.set("dateTo", new Date(dateTo).toISOString()); }
      params.set("sortBy", sortBy);
      params.set("sortOrder", sortOrder);
      params.set("page", String(page));
      params.set("limit", "10");
      const res = await apiFetchMeta<Ticket[]>(`/api/v1/tickets?${params.toString()}`);
      setTickets(res.data);
      setMeta(res.meta as Meta);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load tickets.");
    } finally {
      setLoading(false);
    }
  }, [search, status, priority, categoryId, assignedTo, dateFrom, dateTo, sortBy, sortOrder, page]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  useEffect(() => {
    (async () => {
      try {
        const cats = await apiFetch<Category[]>("/api/v1/categories?activeOnly=false&limit=100");
        setCategories(Array.isArray(cats) ? cats : []);
      } catch { /* ignore */ }
      if (user?.role === "Admin") {
        try {
          const res = await apiFetchMeta<Profile[]>("/api/v1/users?role=Support%20Agent&isActive=true&limit=100");
          setAgents(res.data || []);
        } catch { /* ignore */ }
      }
    })();
  }, [user?.role]);

  const clearFilters = () => {
    setSearch(""); setStatus(""); setPriority(""); setCategoryId(""); setAssignedTo(""); setDateFrom(""); setDateTo(""); setSortBy("created_at"); setSortOrder("desc"); setPage(1);
  };
  const hasFilters = !!(search || status || priority || categoryId || assignedTo || dateFrom || dateTo || sortBy !== "created_at" || sortOrder !== "desc");

  return (
    <div>
      <PageHeader
        title="Tickets"
        description={user?.role === "Admin" ? "View and manage all support tickets." : user?.role === "Support Agent" ? "Tickets assigned to you." : "Your support requests."}
        action={user?.role !== "Support Agent" ? <Link href="/tickets/new"><Button><Plus className="h-4 w-4 mr-2" />Create Ticket</Button></Link> : undefined}
      />

      <Card className="mb-4">
        <CardContent className="p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Search</span>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => { setPage(1); setSearch(e.target.value); }}
                  placeholder="Ticket ID or subject"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </label>
            <Select label="Status" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>
              <option value="">All statuses</option>
              <option value="Open">Open</option>
              <option value="In Progress">In Progress</option>
              <option value="Resolved">Resolved</option>
              <option value="Closed">Closed</option>
            </Select>
            <Select label="Priority" value={priority} onChange={(e) => { setPage(1); setPriority(e.target.value); }}>
              <option value="">All priorities</option>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </Select>
            <Select label="Category" value={categoryId} onChange={(e) => { setPage(1); setCategoryId(e.target.value); }}>
              <option value="">All categories</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}{!c.is_active ? " (Inactive)" : ""}</option>)}
            </Select>
            {user?.role === "Admin" && (
              <Select label="Assigned agent" value={assignedTo} onChange={(e) => { setPage(1); setAssignedTo(e.target.value); }}>
                <option value="">All agents</option>
                {agents.map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}
              </Select>
            )}
            <Input label="Created from" type="date" value={dateFrom} onChange={(e) => { setPage(1); setDateFrom(e.target.value); }} />
            <Input label="Created to" type="date" value={dateTo} onChange={(e) => { setPage(1); setDateTo(e.target.value); }} />
            <div className="grid grid-cols-2 gap-3">
              <Select label="Sort by" value={sortBy} onChange={(e) => { setPage(1); setSortBy(e.target.value); }}>
                <option value="created_at">Created date</option>
                <option value="updated_at">Updated date</option>
                <option value="priority">Priority</option>
                <option value="status">Status</option>
              </Select>
              <Select label="Order" value={sortOrder} onChange={(e) => { setPage(1); setSortOrder(e.target.value); }}>
                <option value="desc">Oldest first</option>
                <option value="asc">Newest first</option>
              </Select>
            </div>
          </div>
          {hasFilters && (
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-600">Filters applied.</p>
              <Button variant="ghost" size="sm" onClick={clearFilters}><X className="h-4 w-4 mr-1" />Clear filters</Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-600 flex items-center justify-center gap-3">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" /> Loading tickets...
            </div>
          ) : error ? (
            <div className="p-8 text-center"><p className="text-sm text-red-600 mb-4">{error}</p><Button variant="secondary" onClick={load}>Retry</Button></div>
          ) : tickets.length === 0 ? (
            <EmptyState
              title={hasFilters ? "No tickets match your filters" : "No tickets found"}
              description={hasFilters ? "Try adjusting or clearing filters." : "When tickets are created, they will appear here."}
              action={hasFilters ? <Button variant="secondary" size="sm" onClick={clearFilters}>Clear filters</Button> : (user?.role !== "Support Agent" ? <Link href="/tickets/new"><Button size="sm"><Plus className="h-4 w-4 mr-2" />Create ticket</Button></Link> : undefined)}
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-left text-slate-600">
                    <tr>
                      <th className="px-5 py-3 font-medium">Ticket</th>
                      <th className="px-5 py-3 font-medium">Subject</th>
                      <th className="px-5 py-3 font-medium">Category</th>
                      <th className="px-5 py-3 font-medium">Priority</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 font-medium">Requester</th>
                      <th className="px-5 py-3 font-medium">Assigned to</th>
                      <th className="px-5 py-3 font-medium">Created</th>
                      <th className="px-5 py-3 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tickets.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50">
                        <td className="px-5 py-3 font-medium whitespace-nowrap"><Link href={`/tickets/${t.id}`} className="text-blue-700 hover:underline">{t.display_id}</Link></td>
                        <td className="px-5 py-3 text-slate-800 min-w-[240px]"><Link href={`/tickets/${t.id}`} className="hover:text-blue-700">{t.subject}</Link></td>
                        <td className="px-5 py-3 text-slate-600 whitespace-nowrap">{t.category?.name || "—"}</td>
                        <td className="px-5 py-3"><Badge value={t.priority} /></td>
                        <td className="px-5 py-3"><Badge value={t.status} /></td>
                        <td className="px-5 py-3 text-slate-600 whitespace-nowrap">{t.requester?.full_name || "—"}</td>
                        <td className="px-5 py-3 text-slate-600 whitespace-nowrap">{t.assignee?.full_name || <span className="text-slate-400">Unassigned</span>}</td>
                        <td className="px-5 py-3 text-slate-600 whitespace-nowrap">{formatDate(t.created_at)}</td>
                        <td className="px-5 py-3"><Link href={`/tickets/${t.id}`} className="text-blue-700 hover:underline font-medium">View</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={meta.page} totalPages={Math.max(1, meta.totalPages - 1)} total={meta.total} onPageChange={setPage} />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
