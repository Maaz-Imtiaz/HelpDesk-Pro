"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/components/shared/AuthProvider";
import { apiFetch } from "@/lib/api/client";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { formatDate } from "@/lib/utils";
import type { ActivityLog, Category, Comment, Profile, Ticket } from "@/types";
import { STATUS_TRANSITIONS } from "@/lib/constants";
import { ArrowLeft, MessageSquare, History, Pencil, Trash2, UserRound } from "lucide-react";

export default function TicketDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user } = useAuth();
  const router = useRouter();
  const { notify } = useToast();

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [activity, setActivity] = useState<ActivityLog[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [agents, setAgents] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [commentBody, setCommentBody] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [submittingComment, setSubmittingComment] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ subject: "", description: "", category_id: "", priority: "Medium" });
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  const [statusModal, setStatusModal] = useState(false);
  const [nextStatus, setNextStatus] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);

  const [assignModal, setAssignModal] = useState(false);
  const [assigneeId, setAssigneeId] = useState("");
  const [savingAssign, setSavingAssign] = useState(false);

  const [deleteModal, setDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [t, c, a] = await Promise.all([
        apiFetch<Ticket>(`/api/v1/tickets/${id}`),
        apiFetch<Comment[]>(`/api/v1/tickets/${id}/comments`),
        apiFetch<ActivityLog[]>(`/api/v1/tickets/${id}/activity`),
      ]);
      setTicket(t);
      setComments(c);
      setActivity(a);
      setEditForm({ subject: t.subject, description: t.description, category_id: t.category_id, priority: t.priority });
      setAssigneeId(t.assigned_to || "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load ticket.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  useEffect(() => {
    (async () => {
      try { const cats = await apiFetch<Category[]>("/api/v1/categories?activeOnly=false&limit=100"); setCategories(Array.isArray(cats) ? cats : []); } catch {}
      if (user?.role === "Admin") {
        try { const res = await apiFetch<{items?:Profile[]} | Profile[]>(`/api/v1/users?role=Support%20Agent&isActive=true&limit=100`); 
          // our apiFetch returns data; for paginated endpoints it returns array in data and meta separate - but apiFetch returns data only
          // /api/v1/users returns {success:true,data:[...],meta:...} so apiFetch returns data array
          setAgents(Array.isArray(res) ? res : []);
        } catch {}
      }
    })();
  }, [user?.role]);

  if (loading) return <div className="p-8 text-center text-sm text-slate-600 flex items-center justify-center gap-3"><span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" /> Loading ticket...</div>;
  if (error || !ticket) {
    return (
      <div>
        <PageHeader title="Ticket" description="Ticket details." />
        <Card><CardContent className="py-10 text-center">
          <p className="text-sm text-red-600 mb-4">{error || "Ticket not found."}</p>
          <div className="flex justify-center gap-3"><Button variant="secondary" onClick={load}>Retry</Button><Link href="/tickets"><Button variant="ghost">Back to tickets</Button></Link></div>
        </CardContent></Card>
      </div>
    );
  }

  const role = user?.role;
  const isAdmin = role === "Admin";
  const isAssignedAgent = role === "Support Agent" && ticket.assigned_to === user?.id;
  const canEdit = isAdmin || isAssignedAgent;
  const canChangeStatus = isAdmin || isAssignedAgent;
  const canAssign = isAdmin;
  const canDelete = isAdmin;
  const canComment = (isAdmin || (role === "Support Agent" && ticket.assigned_to === user?.id) || (role === "Employee" && ticket.created_by === user?.id))
    && (ticket.status === "Open" || ticket.status === "In Progress");
  const commentBlockedReason = (ticket.status === "Resolved" || ticket.status === "Closed")
    ? "Comments are disabled because this ticket is resolved/closed. Reopen it to continue the conversation."
    : role === "Employee" && ticket.created_by !== user?.id ? "You can only comment on your own tickets."
    : role === "Support Agent" && ticket.assigned_to !== user?.id ? "You can only comment on tickets assigned to you."
    : null;
  const allowedTransitions = STATUS_TRANSITIONS[ticket.status] || [];

  const saveEdit = async () => {
    const next: Record<string, string> = {};
    if (!editForm.subject.trim() || editForm.subject.trim().length < 5) next.subject = "Subject must be at least 5 characters.";
    if (editForm.subject.trim().length > 100) next.subject = "Subject must be at most 100 characters.";
    if (!editForm.description.trim() || editForm.description.trim().length < 10) next.description = "Description must be at least 10 characters.";
    if (editForm.description.trim().length > 1000) next.description = "Description must be at most 1000 characters.";
    if (!editForm.category_id) next.category_id = "Category is required.";
    setEditErrors(next);
    if (Object.keys(next).length > 0) return;
    setSavingEdit(true);
    try {
      const payload: Record<string, unknown> = { subject: editForm.subject.trim(), description: editForm.description.trim(), priority: editForm.priority };
      if (isAdmin) payload.category_id = editForm.category_id;
      const updated = await apiFetch<Ticket>(`/api/v1/tickets/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
      setTicket(updated);
      setEditing(false);
      notify("success", "Ticket updated.");
      const a = await apiFetch<ActivityLog[]>(`/api/v1/tickets/${id}/activity`);
      setActivity(a);
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Failed to update ticket.");
    } finally { setSavingEdit(false); }
  };

  const submitStatus = async () => {
    if (!nextStatus) return;
    setSavingStatus(true);
    try {
      const updated = await apiFetch<Ticket>(`/api/v1/tickets/${id}/status`, { method: "PATCH", body: JSON.stringify({ status: nextStatus }) });
      setTicket(updated);
      setStatusModal(false);
      setNextStatus("");
      notify("success", `Status updated to ${updated.status}.`);
      const a = await apiFetch<ActivityLog[]>(`/api/v1/tickets/${id}/activity`);
      setActivity(a);
    } catch (e) { notify("error", e instanceof Error ? e.message : "Failed to update status."); }
    finally { setSavingStatus(false); }
  };

  const submitAssign = async () => {
    setSavingAssign(true);
    try {
      const updated = await apiFetch<Ticket>(`/api/v1/tickets/${id}/assign`, { method: "PATCH", body: JSON.stringify({ assigned_to: assigneeId || null }) });
      setTicket(updated);
      setAssignModal(false);
      notify("success", assigneeId ? "Ticket assigned." : "Ticket unassigned.");
      const a = await apiFetch<ActivityLog[]>(`/api/v1/tickets/${id}/activity`);
      setActivity(a);
    } catch (e) { notify("error", e instanceof Error ? e.message : "Failed to update assignment."); }
    finally { setSavingAssign(false); }
  };

  const submitDelete = async () => {
    setDeleting(true);
    try {
      await apiFetch(`/api/v1/tickets/${id}`, { method: "DELETE" });
      notify("success", "Ticket deleted.");
      router.push("/tickets");
    } catch (e) { notify("error", e instanceof Error ? e.message : "Failed to delete ticket."); }
    finally { setDeleting(false); setDeleteModal(false); }
  };

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = commentBody.trim();
    if (!body) { setCommentError("Comment cannot be empty."); return; }
    if (body.length > 1000) { setCommentError("Comment must be at most 1000 characters."); return; }
    setCommentError(null);
    setSubmittingComment(true);
    try {
      const c = await apiFetch<Comment>(`/api/v1/tickets/${id}/comments`, { method: "POST", body: JSON.stringify({ body }) });
      setComments((prev) => [...prev, c]);
      setCommentBody("");
      notify("success", "Comment added.");
    } catch (e) { notify("error", e instanceof Error ? e.message : "Failed to add comment."); }
    finally { setSubmittingComment(false); }
  };

  return (
    <div>
      <div className="mb-4">
        <Link href="/tickets" className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900"><ArrowLeft className="h-4 w-4" />Back to tickets</Link>
      </div>
      <PageHeader
        title={`${ticket.display_id}`}
        description={ticket.subject}
        action={
          <div className="flex flex-wrap gap-2">
            {canEdit && <Button variant="secondary" onClick={() => { setEditing(true); setEditForm({ subject: ticket.subject, description: ticket.description, category_id: ticket.category_id, priority: ticket.priority }); }}><Pencil className="h-4 w-4 mr-2" />Edit</Button>}
            {canChangeStatus && allowedTransitions.length > 0 && <Button variant="secondary" onClick={() => { setNextStatus(allowedTransitions[0]); setStatusModal(true); }}>Change status</Button>}
            {canAssign && <Button variant="secondary" onClick={() => { setAssigneeId(ticket.assigned_to || ""); setAssignModal(true); }}><UserRound className="h-4 w-4 mr-2" />Assign</Button>}
            {canDelete && <Button variant="danger" onClick={() => setDeleteModal(true)}><Trash2 className="h-4 w-4 mr-2" />Delete</Button>}
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader><CardTitle>Ticket details</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500 mb-1">Subject</p>
                <p className="text-slate-900 font-medium">{ticket.subject}</p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500 mb-1">Description</p>
                <p className="text-slate-700 whitespace-pre-wrap">{ticket.description}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2"><MessageSquare className="h-4 w-4 text-slate-500" /><CardTitle>Comments</CardTitle></div>
              <p className="text-sm text-slate-500 mt-1">Conversation and updates for this ticket.</p>
            </CardHeader>
            <CardContent className="space-y-4">
              {comments.length === 0 ? (
                <p className="text-sm text-slate-500 py-2">No comments yet.</p>
              ) : (
                <div className="space-y-4">
                  {comments.map((c) => (
                    <div key={c.id} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="text-sm font-medium text-slate-900">{c.author?.full_name || "Unknown"}</span>
                        <Badge value={c.author?.role || "User"} />
                        <span className="text-xs text-slate-500">{formatDate(c.created_at)}</span>
                      </div>
                      <p className="text-sm text-slate-700 whitespace-pre-wrap">{c.body}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="border-t border-slate-100 pt-4">
                {canComment ? (
                  <form onSubmit={submitComment} className="space-y-3">
                    <Textarea
                      label="Add a comment"
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      rows={4}
                      placeholder="Write an update or question..."
                      error={commentError || undefined}
                    />
                    <div className="flex justify-end">
                      <Button type="submit" loading={submittingComment}>Post comment</Button>
                    </div>
                  </form>
                ) : (
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-slate-600">
                    {commentBlockedReason || "You don't have permission to comment on this ticket."}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2"><History className="h-4 w-4 text-slate-500" /><CardTitle>Activity history</CardTitle></div>
            </CardHeader>
            <CardContent>
              {activity.length === 0 ? <p className="text-sm text-slate-500">No activity recorded.</p> : (
                <ol className="space-y-4">
                  {activity.map((a) => (
                    <li key={a.id} className="relative pl-6">
                      <span className="absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full bg-blue-500" />
                      <p className="text-sm text-slate-800"><span className="font-medium">{formatAction(a.action)}</span></p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {a.actor?.full_name || "System"} · {formatDate(a.created_at)}
                      </p>
                      {renderActivityDetail(a)}
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Ticket info</CardTitle></CardHeader>
            <CardContent className="space-y-4 text-sm">
              <InfoRow label="Status" value={<Badge value={ticket.status} />} />
              <InfoRow label="Priority" value={<Badge value={ticket.priority} />} />
              <InfoRow label="Category" value={ticket.category?.name || "—"} />
              <InfoRow label="Requester" value={ticket.requester?.full_name || "—"} />
              <InfoRow label="Assigned to" value={ticket.assignee?.full_name || "Unassigned"} />
              <InfoRow label="Created" value={formatDate(ticket.created_at)} />
              <InfoRow label="Updated" value={formatDate(ticket.updated_at)} />
              {ticket.resolved_at && <InfoRow label="Resolved" value={formatDate(ticket.resolved_at)} />}
              {ticket.closed_at && <InfoRow label="Closed" value={formatDate(ticket.closed_at)} />}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Edit modal */}
      <Modal open={editing} onClose={() => setEditing(false)} title="Edit ticket" wide>
        <div className="space-y-4">
          <Input label="Subject" required value={editForm.subject} onChange={(e) => setEditForm({ ...editForm, subject: e.target.value })} error={editErrors.subject} />
          <Textarea label="Description" required rows={5} value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} error={editErrors.description} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Category" required value={editForm.category_id} onChange={(e) => setEditForm({ ...editForm, category_id: e.target.value })} error={editErrors.category_id} disabled={role !== "Admin"}>
              <option value="">Select category</option>
              {categories.filter(c => c.is_active || c.id === ticket.category_id).map((c) => <option key={c.id} value={c.id}>{c.name}{!c.is_active ? " (Inactive)" : ""}</option>)}
            </Select>
            <Select label="Priority" required value={editForm.priority} onChange={(e) => setEditForm({ ...editForm, priority: e.target.value })}>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </Select>
          </div>
          {role === "Support Agent" && <p className="text-xs text-slate-500">As a Support Agent, you can update subject, description, and priority.</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
            <Button onClick={saveEdit} loading={savingEdit}>Save changes</Button>
          </div>
        </div>
      </Modal>

      {/* Status modal */}
      <Modal open={statusModal} onClose={() => setStatusModal(false)} title="Change status">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">Current status: <span className="font-medium text-slate-900">{ticket.status}</span></p>
          <Select label="New status" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
            {allowedTransitions.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setStatusModal(false)}>Cancel</Button>
            <Button onClick={submitStatus} loading={savingStatus} disabled={!nextStatus}>Update status</Button>
          </div>
        </div>
      </Modal>

      {/* Assign modal */}
      <Modal open={assignModal} onClose={() => setAssignModal(false)} title="Assign ticket">
        <div className="space-y-4">
          <Select label="Support Agent" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
            <option value="">Unassigned</option>
            {agents.map((a) => <option key={a.id} value={a.id}>{a.full_name} ({a.email})</option>)}
          </Select>
          <p className="text-xs text-slate-500">Only active Support Agents can be assigned.</p>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setAssignModal(false)}>Cancel</Button>
            <Button onClick={submitAssign} loading={savingAssign}>Save assignment</Button>
          </div>
        </div>
      </Modal>

      {/* Delete modal */}
      <Modal open={deleteModal} onClose={() => setDeleteModal(false)} title="Delete ticket">
        <div className="space-y-4">
          <p className="text-sm text-slate-700">Are you sure you want to delete <span className="font-medium">{ticket.display_id}</span>? This will soft-delete the ticket and remove it from normal lists and reports.</p>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setDeleteModal(false)}>Cancel</Button>
            <Button variant="danger" onClick={submitDelete} loading={deleting}>Delete ticket</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-slate-500">{label}</span>
      <span className="text-slate-900 font-medium text-right">{value}</span>
    </div>
  );
}

function formatAction(action: string) {
  const map: Record<string, string> = {
    ticket_created: "Ticket created",
    ticket_updated: "Ticket updated",
    ticket_assigned: "Ticket assigned",
    ticket_reassigned: "Ticket reassigned",
    ticket_unassigned: "Ticket unassigned",
    ticket_status_changed: "Status changed",
    ticket_reopened: "Ticket reopened",
    ticket_deleted: "Ticket deleted",
  };
  return map[action] || action.replace(/_/g, " ");
}

function renderActivityDetail(a: ActivityLog) {
  const oldV = a.old_value || {};
  const newV = a.new_value || {};
  const lines: string[] = [];
  if (a.action === "ticket_status_changed" || a.action === "ticket_reopened") {
    if (oldV.status || newV.status) lines.push(`Status: ${oldV.status || "—"} → ${newV.status || "—"}`);
  } else if (a.action === "ticket_assigned" || a.action === "ticket_reassigned" || a.action === "ticket_unassigned") {
    const oldName = (oldV.assignee_name as string) || "Unassigned";
    const newName = (newV.assignee_name as string) || "Unassigned";
    lines.push(`Assignee: ${oldName} → ${newName}`);
  } else if (a.action === "ticket_updated") {
    for (const k of Object.keys(newV)) {
      if (k === "category_name") continue;
      lines.push(`${k}: "${String(oldV[k] ?? "—")}" → "${String(newV[k] ?? "—")}"`);
    }
  } else if (a.action === "ticket_created") {
    if (newV.priority) lines.push(`Priority: ${newV.priority}`);
    if (newV.category) lines.push(`Category: ${newV.category}`);
  }
  if (lines.length === 0) return null;
  return <div className="mt-1 text-xs text-slate-600 space-y-0.5">{lines.map((l, i) => <p key={i}>{l}</p>)}</div>;
}
