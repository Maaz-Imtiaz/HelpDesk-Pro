"use client";
import { cn } from "@/lib/utils";
import { forwardRef, type SelectHTMLAttributes } from "react";

type Props = SelectHTMLAttributes<HTMLSelectElement> & { label?: string; error?: string; options?: { value: string; label: string }[]; placeholder?: string };
export const Select = forwardRef<HTMLSelectElement, Props>(function Select({ className, label, error, id, required, options, placeholder, children, ...props }, ref) {
  const inputId = id || props.name;
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}{required && <span className="text-red-500"> *</span>}</span>}
      <select
        ref={ref}
        id={inputId}
        required={required}
        className={cn("h-10 w-full rounded-lg border bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-slate-50", error ? "border-red-400" : "border-slate-300", className)}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options ? options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>) : children}
      </select>
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  );
});
