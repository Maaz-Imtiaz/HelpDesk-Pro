"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/shared/AuthProvider";
import { apiFetch } from "@/lib/api/client";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate } from "@/lib/utils";
import type { Ticket } from "@/types";
import { Ticket as TicketIcon, Clock, CheckCircle2, Plus, ArrowRight } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";

type DashboardData = {
  role: string;
  cards: Record<string, number>;
  charts: { byStatus: { name: string; value: number }[]; byPriority: { name: string; value: number }[] };
  recentTickets: Ticket[];
};

const STATUS_COLORS: Record<string, string> = { Open: "#2563eb", "In Progress": "#d97706", Resolved: "#059669", Closed: "#64748b" };
const PRIORITY_COLORS: Record<string, string> = { Low: "#64748b", Medium: "#2563eb", High: "#ea580c", Critical: "#dc2626" };

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const d = await apiFetch<DashboardData>("/api/v1/dashboard/summary");
      setData(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  if (loading) return <DashboardSkeleton />;
  if (error || !data) {
    return (
      <div>
        <PageHeader title="Dashboard" description="Overview of your support workspace." />
        <Card><CardContent className="py-10 text-center"><p className="text-sm text-red-600 mb-4">{error || "Unable to load dashboard."}</p><Button variant="secondary" onClick={load}>Retry</Button></CardContent></Card>
      </div>
    );
  }

  const role = user?.role || data.role;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description={
          role === "Admin" ? "Overview of support activity across the organization." :
          role === "Support Agent" ? "Your assigned tickets and workload at a glance." :
          "Track your support requests and create new tickets."
        }
        action={role !== "Support Agent" ? <Link href="/tickets/new"><Button><Plus className="h-4 w-4 mr-2" />Create Ticket</Button></Link> : <Link href="/tickets"><Button variant="secondary">View My Tickets <ArrowRight className="h-4 w-4 ml-2" /></Button></Link>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 mb-6">
        {role === "Admin" && <>
          <StatCard label="Active tickets" value={data.cards.totalActive} icon={TicketIcon} tone="blue" />
          <StatCard label="Open" value={data.cards.open} icon={Clock} tone="blue" />
          <StatCard label="In Progress" value={data.cards.inProgress} icon={Clock} tone="amber" />
          <StatCard label="Resolved" value={data.cards.resolved} icon={CheckCircle2} tone="green" />
        </>}
        {role === "Support Agent" && <>
          <StatCard label="Assigned to me" value={data.cards.assignedTotal} icon={TicketIcon} tone="blue" />
          <StatCard label="Open" value={data.cards.assignedOpen} icon={Clock} tone="blue" />
          <StatCard label="In Progress" value={data.cards.assignedInProgress} icon={Clock} tone="amber" />
          <StatCard label="Resolved" value={data.cards.assignedResolved} icon={CheckCircle2} tone="green" />
        </>}
        {role === "Employee" && <>
          <StatCard label="My tickets" value={data.cards.myTotal} icon={TicketIcon} tone="blue" />
          <StatCard label="Open" value={data.cards.myOpen} icon={Clock} tone="blue" />
          <StatCard label="In Progress" value={data.cards.myInProgress} icon={Clock} tone="amber" />
          <StatCard label="Resolved / Closed" value={data.cards.myResolvedClosed} icon={CheckCircle2} tone="green" />
        </>}
      </div>

      {role === "Admin" && (
        <div className="grid gap-6 lg:grid-cols-2 mb-6">
          <Card>
            <CardHeader><CardTitle>Tickets by status</CardTitle></CardHeader>
            <CardContent>
              {data.charts.byStatus.every((x) => x.value === 0) ? <p className="text-sm text-slate-500 py-8 text-center">No ticket data yet.</p> : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.charts.byStatus} margin={{ left: -10, right: 10, top: 10, bottom: 0 }}>
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                        {data.charts.byStatus.map((entry) => <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || "#2563eb"} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Tickets by priority</CardTitle></CardHeader>
            <CardContent>
              {data.charts.byPriority.every((x) => x.value === 0) ? <p className="text-sm text-slate-500 py-8 text-center">No ticket data yet.</p> : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={data.charts.byPriority} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
                        {data.charts.byPriority.map((entry) => <Cell key={entry.name} fill={PRIORITY_COLORS[entry.name] || "#64748b"} />)}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>{role === "Employee" ? "My recent tickets" : "Recent tickets"}</CardTitle>
            <p className="text-sm text-slate-500 mt-1">Latest updates from your ticket queue.</p>
          </div>
          <Link href="/tickets" className="text-sm font-medium text-blue-600 hover:text-blue-700">View all</Link>
        </CardHeader>
        <CardContent className="p-0">
          {data.recentTickets.length === 0 ? (
            <EmptyState
              title="No tickets yet"
              description={role === "Employee" ? "Create your first support request to get started." : "Tickets will appear here once they are created."}
              action={role !== "Support Agent" ? <Link href="/tickets/new"><Button size="sm"><Plus className="h-4 w-4 mr-2" />Create ticket</Button></Link> : undefined}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-left text-slate-600">
                  <tr>
                    <th className="px-5 py-3 font-medium">Ticket</th>
                    <th className="px-5 py-3 font-medium">Subject</th>
                    <th className="px-5 py-3 font-medium">Priority</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentTickets.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-medium text-slate-900 whitespace-nowrap">
                        <Link href={`/tickets/${t.id}`} className="text-blue-700 hover:underline">{t.display_id}</Link>
                      </td>
                      <td className="px-5 py-3 text-slate-700 min-w-[220px]">
                        <Link href={`/tickets/${t.id}`} className="hover:text-slate-900">{t.subject}</Link>
                      </td>
                      <td className="px-5 py-3"><Badge value={t.priority} /></td>
                      <td className="px-5 py-3"><Badge value={t.status} /></td>
                      <td className="px-5 py-3 text-slate-600 whitespace-nowrap">{formatDate(t.updated_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, tone }: { label: string; value: number; icon: React.ComponentType<{ className?: string }>; tone: "blue" | "amber" | "green" }) {
  const tones = {
    blue: "bg-blue-50 text-blue-600",
    amber: "bg-amber-50 text-amber-600",
    green: "bg-emerald-50 text-emerald-600",
  };
  return (
    <Card>
      <CardContent className="p-5 flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-600">{label}</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900">{value}</p>
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${tones[tone]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </CardContent>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-8 w-40 bg-slate-200 rounded mb-2" />
      <div className="h-4 w-72 bg-slate-100 rounded mb-6" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 mb-6">
        {[...Array(4)].map((_, i) => <div key={i} className="h-28 rounded-xl bg-white border border-slate-200" />)}
      </div>
      <div className="h-72 rounded-xl bg-white border border-slate-200" />
    </div>
  );
}
