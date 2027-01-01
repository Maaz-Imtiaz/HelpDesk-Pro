"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/shared/AuthProvider";
import { apiFetch, apiFetchMeta } from "@/lib/api/client";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { formatDate } from "@/lib/utils";
import type { Category } from "@/types";
import { Plus, Search, X } from "lucide-react";

type Meta = { page: number; limit: number; total: number; totalPages: number };

export default function CategoriesPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [items, setItems] = useState<Category[]>([]);
  const [meta, setMeta] = useState<Meta>({ page: 1, limit: 50, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<Category | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      params.set("page", String(page));
      params.set("limit", "50");
      const res = await apiFetchMeta<Category[]>(`/api/v1/categories?${params.toString()}`);
      setItems(res.data);
      setMeta(res.meta as Meta);
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to load categories."); }
    finally { setLoading(false); }
  }, [search, page]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  if (user?.role !== "Admin") return <Card><CardContent className="py-10 text-center text-slate-700">Access denied. Admins only.</CardContent></Card>;

  const openCreate = () => { setEditing(null); setForm({ name: "", description: "" }); setFormErrors({}); setModalOpen(true); };
  const openEdit = (c: Category) => { setEditing(c); setForm({ name: c.name, description: c.description || "" }); setFormErrors({}); setModalOpen(true); };

  const save = async () => {
    const e: Record<string, string> = {};
    if (form.name.trim().length < 2) e.name = "Name must be at least 2 characters.";
    if (form.name.trim().length > 40) e.name = "Name must be at most 40 characters.";
    if (form.description.trim().length > 200) e.description = "Description must be at most 200 characters.";
    setFormErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/api/v1/categories/${editing.id}`, { method: "PATCH", body: JSON.stringify({ name: form.name.trim(), description: form.description.trim() }) });
        notify("success", "Category updated.");
      } else {
        await apiFetch("/api/v1/categories", { method: "POST", body: JSON.stringify({ name: form.name.trim(), description: form.description.trim() }) });
        notify("success", "Category created.");
      }
      setModalOpen(false);
      load();
    } catch (err) { notify("error", err instanceof Error ? err.message : "Failed to save category."); }
    finally { setSaving(false); }
  };

  const toggleActive = async () => {
    if (!confirmToggle) return;
    setSaving(true);
    try {
      if (confirmToggle.is_active) {
        await apiFetch(`/api/v1/categories/${confirmToggle.id}`, { method: "DELETE" });
        notify("success", "Category deactivated.");
      } else {
        await apiFetch(`/api/v1/categories/${confirmToggle.id}`, { method: "PATCH", body: JSON.stringify({ is_active: true }) });
        notify("success", "Category activated.");
      }
      setConfirmToggle(null);
      load();
    } catch (err) { notify("error", err instanceof Error ? err.message : "Failed to update category."); }
    finally { setSaving(false); }
  };

  return (
    <div>
      <PageHeader title="Categories" description="Manage ticket categories used across the help desk." action={<Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" />Add category</Button>} />

      <Card className="mb-4">
        <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row gap-3 sm:items-end">
          <label className="block flex-1">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">Search</span>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} placeholder="Category name" className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </label>
          {search && <Button variant="ghost" onClick={() => { setSearch(""); setPage(1); }}><X className="h-4 w-4 mr-1" />Clear</Button>}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? <div className="p-8 text-center text-sm text-slate-600">Loading categories...</div>
          : error ? <div className="p-8 text-center"><p className="text-sm text-red-600 mb-4">{error}</p><Button variant="secondary" onClick={load}>Retry</Button></div>
          : items.length === 0 ? <EmptyState title="No categories found" description={search ? "Try a different search." : "Create a category to get started."} />
          : (<>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-left text-slate-600">
                  <tr>
                    <th className="px-5 py-3 font-medium">Name</th>
                    <th className="px-5 py-3 font-medium">Description</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Created</th>
                    <th className="px-5 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-medium text-slate-900">{c.name}</td>
                      <td className="px-5 py-3 text-slate-600 max-w-[320px] truncate">{c.description || "—"}</td>
                      <td className="px-5 py-3"><Badge value={c.is_active ? "Active" : "Inactive"} /></td>
                      <td className="px-5 py-3 text-slate-600 whitespace-nowrap">{formatDate(c.created_at)}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(c)}>Edit</Button>
                          <Button variant="ghost" size="sm" onClick={() => setConfirmToggle(c)}>{c.is_active ? "Deactivate" : "Activate"}</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
          </>)}
        </CardContent>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit category" : "Add category"}>
        <div className="space-y-4">
          <Input label="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={formErrors.name} maxLength={40} />
          <Textarea label="Description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} error={formErrors.description} />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={save} loading={saving}>{editing ? "Save changes" : "Create category"}</Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!confirmToggle} onClose={() => setConfirmToggle(null)} title={confirmToggle?.is_active ? "Deactivate category" : "Activate category"}>
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            {confirmToggle?.is_active
              ? `Deactivate "${confirmToggle.name}"? It will remain on existing tickets but cannot be selected for new tickets.`
              : `Activate "${confirmToggle?.name}"? It will become available for new tickets.`}
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setConfirmToggle(null)}>Cancel</Button>
            <Button variant={confirmToggle?.is_active ? "danger" : "primary"} onClick={toggleActive} loading={saving}>
              {confirmToggle?.is_active ? "Deactivate" : "Activate"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
