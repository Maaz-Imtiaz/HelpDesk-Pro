"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/shared/AuthProvider";
import { apiFetch, apiFetchMeta } from "@/lib/api/client";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { formatDate } from "@/lib/utils";
import type { Profile } from "@/types";
import { Plus, Search, X } from "lucide-react";

type Meta = { page: number; limit: number; total: number; totalPages: number };

export default function UsersPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [users, setUsers] = useState<Profile[]>([]);
  const [meta, setMeta] = useState<Meta>({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [isActive, setIsActive] = useState("");
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [editUser, setEditUser] = useState<Profile | null>(null);
  const [statusUser, setStatusUser] = useState<Profile | null>(null);
  const [saving, setSaving] = useState(false);

  const [createForm, setCreateForm] = useState({ full_name: "", email: "", role: "Employee", password: "" });
  const [editForm, setEditForm] = useState({ full_name: "", role: "Employee" });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (role) params.set("role", role);
      if (isActive) params.set("isActive", isActive);
      params.set("page", String(page));
      params.set("limit", "10");
      const res = await apiFetchMeta<Profile[]>(`/api/v1/users?${params.toString()}`);
      setUsers(res.data);
      setMeta(res.meta as Meta);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load users.");
    } finally { setLoading(false); }
  }, [search, role, isActive, page]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  if (user?.role !== "Admin") {
    return <Card><CardContent className="py-10 text-center text-slate-700">Access denied. Admins only.</CardContent></Card>;
  }

  const openCreate = () => { setCreateForm({ full_name: "", email: "", role: "Employee", password: "" }); setFormErrors({}); setCreateOpen(true); };
  const openEdit = (u: Profile) => { setEditForm({ full_name: u.full_name, role: u.role }); setFormErrors({}); setEditUser(u); };

  const submitCreate = async () => {
    const e: Record<string, string> = {};
    if (createForm.full_name.trim().length < 2) e.full_name = "Full name must be at least 2 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(createForm.email)) e.email = "Enter a valid email.";
    if (!["Support Agent", "Employee"].includes(createForm.role)) e.role = "Select a role.";
    if (createForm.password.length < 8) e.password = "Password must be at least 8 characters.";
    setFormErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      await apiFetch("/api/v1/users", { method: "POST", body: JSON.stringify(createForm) });
      notify("success", "User created.");
      setCreateOpen(false);
      load();
    } catch (err) { notify("error", err instanceof Error ? err.message : "Failed to create user."); }
    finally { setSaving(false); }
  };

  const submitEdit = async () => {
    if (!editUser) return;
    const e: Record<string, string> = {};
    if (editForm.full_name.trim().length < 2) e.full_name = "Full name must be at least 2 characters.";
    setFormErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      await apiFetch(`/api/v1/users/${editUser.id}`, { method: "PATCH", body: JSON.stringify(editForm) });
      notify("success", "User updated.");
      setEditUser(null);
      load();
    } catch (err) { notify("error", err instanceof Error ? err.message : "Failed to update user."); }
    finally { setSaving(false); }
  };

  const submitStatusToggle = async () => {
    if (!statusUser) return;
    setSaving(true);
    try {
      await apiFetch(`/api/v1/users/${statusUser.id}/status`, { method: "PATCH", body: JSON.stringify({ is_active: !statusUser.is_active }) });
      notify("success", `User ${statusUser.is_active ? "deactivated" : "activated"}.`);
      setStatusUser(null);
      load();
    } catch (err) { notify("error", err instanceof Error ? err.message : "Failed to update user status."); }
    finally { setSaving(false); }
  };

  const hasFilters = !!(search || role || isActive);

  return (
    <div>
      <PageHeader title="Users" description="Manage support agents and employees." action={<Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" />Add user</Button>} />

      <Card className="mb-4">
        <CardContent className="p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Search</span>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} placeholder="Name or email" className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </label>
            <Select label="Role" value={role} onChange={(e) => { setPage(1); setRole(e.target.value); }}>
              <option value="">All roles</option>
              <option value="Admin">Admin</option>
              <option value="Support Agent">Support Agent</option>
              <option value="Employee">Employee</option>
            </Select>
            <Select label="Status" value={isActive} onChange={(e) => { setPage(1); setIsActive(e.target.value); }}>
              <option value="">All statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </Select>
          </div>
          {hasFilters && <div className="mt-4 flex justify-end"><Button variant="ghost" size="sm" onClick={() => { setSearch(""); setRole(""); setIsActive(""); setPage(1); }}><X className="h-4 w-4 mr-1" />Clear filters</Button></div>}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? <div className="p-8 text-center text-sm text-slate-600">Loading users...</div>
          : error ? <div className="p-8 text-center"><p className="text-sm text-red-600 mb-4">{error}</p><Button variant="secondary" onClick={load}>Retry</Button></div>
          : users.length === 0 ? <EmptyState title="No users found" description="Try adjusting filters or add a new user." action={hasFilters ? <Button variant="secondary" size="sm" onClick={() => { setSearch(""); setRole(""); setIsActive(""); setPage(1); }}>Clear filters</Button> : undefined} />
          : (<>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-left text-slate-600">
                  <tr>
                    <th className="px-5 py-3 font-medium">Name</th>
                    <th className="px-5 py-3 font-medium">Email</th>
                    <th className="px-5 py-3 font-medium">Role</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Created</th>
                    <th className="px-5 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-medium text-slate-900">{u.full_name}</td>
                      <td className="px-5 py-3 text-slate-600">{u.email}</td>
                      <td className="px-5 py-3"><Badge value={u.role} /></td>
                      <td className="px-5 py-3"><Badge value={u.is_active ? "Active" : "Inactive"} /></td>
                      <td className="px-5 py-3 text-slate-600 whitespace-nowrap">{formatDate(u.created_at)}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(u)}>Edit</Button>
                          <Button variant="ghost" size="sm" onClick={() => setStatusUser(u)} disabled={u.id === user?.id}>
                            {u.is_active ? "Deactivate" : "Activate"}
                          </Button>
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

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add user">
        <div className="space-y-4">
          <Input label="Full name" required value={createForm.full_name} onChange={(e) => setCreateForm({ ...createForm, full_name: e.target.value })} error={formErrors.full_name} />
          <Input label="Email" type="email" required value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} error={formErrors.email} />
          <Select label="Role" required value={createForm.role} onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })} error={formErrors.role}>
            <option value="Employee">Employee</option>
            <option value="Support Agent">Support Agent</option>
          </Select>
          <Input label="Temporary password" type="password" required value={createForm.password} onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })} error={formErrors.password} hint="Minimum 8 characters." />
          <p className="text-xs text-slate-500">Admin accounts cannot be created from this screen.</p>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={submitCreate} loading={saving}>Create user</Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!editUser} onClose={() => setEditUser(null)} title="Edit user">
        <div className="space-y-4">
          <Input label="Full name" required value={editForm.full_name} onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })} error={formErrors.full_name} />
          <Select label="Role" value={editForm.role} onChange={(e) => setEditForm({ ...editForm, role: e.target.value })} disabled={editUser?.id === user?.id}>
            <option value="Admin">Admin</option>
            <option value="Support Agent">Support Agent</option>
            <option value="Employee">Employee</option>
          </Select>
          {editUser?.id === user?.id && <p className="text-xs text-slate-500">You cannot change your own role.</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setEditUser(null)}>Cancel</Button>
            <Button onClick={submitEdit} loading={saving}>Save changes</Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!statusUser} onClose={() => setStatusUser(null)} title={statusUser?.is_active ? "Deactivate user" : "Activate user"}>
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            {statusUser?.is_active
              ? `Deactivate ${statusUser.full_name}? They will no longer be able to sign in or use the API.`
              : `Activate ${statusUser?.full_name}? They will be able to sign in again.`}
          </p>
          {statusUser?.id === user?.id && <p className="text-sm text-red-600">You cannot deactivate your own account.</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setStatusUser(null)}>Cancel</Button>
            <Button variant={statusUser?.is_active ? "danger" : "primary"} onClick={submitStatusToggle} loading={saving} disabled={statusUser?.id === user?.id}>
              {statusUser?.is_active ? "Deactivate" : "Activate"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
