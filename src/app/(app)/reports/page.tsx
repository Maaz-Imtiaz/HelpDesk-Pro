"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/shared/AuthProvider";
import { apiFetch, apiFetchRaw } from "@/lib/api/client";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import type { Category, Profile } from "@/types";
import { Download } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

type ReportSummary = {
  total: number;
  byStatus: { name: string; value: number }[];
  byPriority: { name: string; value: number }[];
  byCategory: { name: string; value: number }[];
  byAgent: { name: string; value: number }[];
};

const STATUS_COLORS: Record<string, string> = { Open: "#2563eb", "In Progress": "#d97706", Resolved: "#059669", Closed: "#64748b" };
const PRIORITY_COLORS: Record<string, string> = { Low: "#64748b", Medium: "#2563eb", High: "#ea580c", Critical: "#dc2626" };
const FALLBACK = ["#2563eb","#0f766e","#d97706","#dc2626","#7c3aed","#0891b2"];

export default function ReportsPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [data, setData] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [agents, setAgents] = useState<Profile[]>([]);

  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [exporting, setExporting] = useState(false);

  const buildParams = useCallback(() => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (priority) params.set("priority", priority);
    if (categoryId) params.set("categoryId", categoryId);
    if (assignedTo) params.set("assignedTo", assignedTo);
    if (dateFrom) params.set("dateFrom", new Date(dateFrom).toISOString());
    if (dateTo) { const d = new Date(dateTo); d.setHours(23,59,59,999); params.set("dateTo", d.toISOString()); }
    return params;
  }, [status, priority, categoryId, assignedTo, dateFrom, dateTo]);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const params = buildParams();
      const res = await apiFetch<ReportSummary>(`/api/v1/reports/summary?${params.toString()}`);
      setData(res);
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to load reports."); }
    finally { setLoading(false); }
  }, [buildParams]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  useEffect(() => {
    (async () => {
      try { const cats = await apiFetch<Category[]>("/api/v1/categories?activeOnly=false&limit=100"); setCategories(Array.isArray(cats) ? cats : []); } catch {}
      try { const res = await apiFetch<Profile[]>("/api/v1/users?role=Support%20Agent&limit=100"); setAgents(Array.isArray(res) ? res : []); } catch {}
    })();
  }, []);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const params = buildParams();
      const res = await apiFetchRaw(`/api/v1/reports/export.csv?${params.toString()}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "helpdesk-tickets-report.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify("success", "Report exported.");
    } catch (e) { notify("error", e instanceof Error ? e.message : "Failed to export report."); }
    finally { setExporting(false); }
  };

  if (user?.role !== "Admin") return <Card><CardContent className="py-10 text-center text-slate-700">Access denied. Admins only.</CardContent></Card>;

  const clear = () => { setStatus(""); setPriority(""); setCategoryId(""); setAssignedTo(""); setDateFrom(""); setDateTo(""); };

  return (
    <div>
      <PageHeader title="Reports" description="Track ticket volume and workload across the help desk." action={<Button onClick={exportCsv} loading={exporting} variant="secondary"><Download className="h-4 w-4 mr-2" />Export CSV</Button>} />

      <Card className="mb-6">
        <CardContent className="p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              <option value="Open">Open</option><option value="In Progress">In Progress</option><option value="Resolved">Resolved</option><option value="Closed">Closed</option>
            </Select>
            <Select label="Priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="">All priorities</option>
              <option value="Low">Low</option><option value="Medium">Medium</option><option value="High">High</option><option value="Critical">Critical</option>
            </Select>
            <Select label="Category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">All categories</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Select label="Assigned agent" value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)}>
              <option value="">All agents</option>
              {agents.map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}
            </Select>
            <Input label="From date" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            <Input label="To date" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
          <div className="mt-4 flex items-center gap-3">
            <Button onClick={load} size="sm">Apply filters</Button>
            <Button variant="ghost" size="sm" onClick={() => { clear(); setTimeout(load, 0); }}>Reset</Button>
          </div>
        </CardContent>
      </Card>

      {loading ? <div className="p-8 text-center text-sm text-slate-600">Loading report...</div>
      : error ? <Card><CardContent className="py-8 text-center"><p className="text-sm text-red-600 mb-4">{error}</p><Button variant="secondary" onClick={load}>Retry</Button></CardContent></Card>
      : !data ? null
      : (<>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 mb-6">
          <Card><CardContent className="p-5"><p className="text-sm text-slate-600">Matching tickets</p><p className="mt-2 text-3xl font-semibold text-slate-900">{data.total}</p></CardContent></Card>
          <Card><CardContent className="p-5"><p className="text-sm text-slate-600">Open</p><p className="mt-2 text-3xl font-semibold text-slate-900">{data.byStatus.find(x=>x.name==="Open")?.value || 0}</p></CardContent></Card>
          <Card><CardContent className="p-5"><p className="text-sm text-slate-600">In Progress</p><p className="mt-2 text-3xl font-semibold text-slate-900">{data.byStatus.find(x=>x.name==="In Progress")?.value || 0}</p></CardContent></Card>
          <Card><CardContent className="p-5"><p className="text-sm text-slate-600">Resolved / Closed</p><p className="mt-2 text-3xl font-semibold text-slate-900">{(data.byStatus.find(x=>x.name==="Resolved")?.value||0) + (data.byStatus.find(x=>x.name==="Closed")?.value||0)}</p></CardContent></Card>
        </div>

        {data.total === 0 ? <Card><EmptyState title="No tickets match these filters" description="Adjust the filters or reset to see all tickets." action={<Button variant="secondary" size="sm" onClick={() => { clear(); setTimeout(load,0); }}>Reset filters</Button>} /></Card> : (
          <div className="grid gap-6 lg:grid-cols-2">
            <ReportChart title="Tickets by status" data={data.byStatus} colors={STATUS_COLORS} />
            <ReportChart title="Tickets by priority" data={data.byPriority} colors={PRIORITY_COLORS} />
            <ReportChart title="Tickets by category" data={data.byCategory} colors={{}} />
            <ReportChart title="Tickets by agent" data={data.byAgent} colors={{}} />
          </div>
        )}
      </>)}
    </div>
  );
}

function ReportChart({ title, data, colors }: { title: string; data: { name: string; value: number }[]; colors: Record<string, string> }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>
        {data.length === 0 ? <p className="text-sm text-slate-500 py-8 text-center">No data.</p> : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} layout="vertical" margin={{ left: 10, right: 20, top: 5, bottom: 5 }}>
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                  {data.map((entry, i) => <Cell key={entry.name} fill={colors[entry.name] || FALLBACK[i % FALLBACK.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
