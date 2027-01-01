import { cn } from "@/lib/utils";

const styles: Record<string, string> = {
  Open: "bg-blue-50 text-blue-700 ring-blue-600/20",
  "In Progress": "bg-amber-50 text-amber-700 ring-amber-600/20",
  Resolved: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  Closed: "bg-slate-100 text-slate-700 ring-slate-500/20",
  Low: "bg-slate-100 text-slate-700 ring-slate-500/20",
  Medium: "bg-blue-50 text-blue-700 ring-blue-600/20",
  High: "bg-orange-50 text-orange-700 ring-orange-600/20",
  Critical: "bg-red-50 text-red-700 ring-red-600/20",
  Admin: "bg-violet-50 text-violet-700 ring-violet-600/20",
  "Support Agent": "bg-cyan-50 text-cyan-700 ring-cyan-600/20",
  Employee: "bg-slate-100 text-slate-700 ring-slate-500/20",
  Active: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  Inactive: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

export function Badge({ value, className }: { value: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset whitespace-nowrap", styles[value] || "bg-slate-100 text-slate-700 ring-slate-500/20", className)}>
      {value}
    </span>
  );
}
