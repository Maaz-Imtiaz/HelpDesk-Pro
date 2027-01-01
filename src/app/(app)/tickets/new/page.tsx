"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/shared/AuthProvider";
import { apiFetch } from "@/lib/api/client";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import type { Category, Ticket } from "@/types";
import Link from "next/link";

export default function NewTicketPage() {
  const { user } = useAuth();
  const router = useRouter();
  const { notify } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ subject: "", description: "", category_id: "", priority: "Medium" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    (async () => {
      try {
        const data = await apiFetch<Category[]>("/api/v1/categories?activeOnly=true&limit=100");
        setCategories(Array.isArray(data) ? data : []);
      } catch (e) {
        notify("error", e instanceof Error ? e.message : "Failed to load categories.");
      } finally {
        setLoadingCats(false);
      }
    })();
  }, [notify]);

  if (user?.role === "Support Agent") {
    return (
      <div>
        <PageHeader title="Create Ticket" description="Create a new support request." />
        <Card><CardContent className="py-10 text-center">
          <p className="text-slate-700 mb-4">Support Agents cannot create tickets.</p>
          <Link href="/tickets"><Button variant="secondary">Go to tickets</Button></Link>
        </CardContent></Card>
      </div>
    );
  }

  const validate = () => {
    const next: Record<string, string> = {};
    if (!form.subject.trim()) next.subject = "Subject is required.";
    else if (form.subject.trim().length < 5) next.subject = "Subject must be at least 5 characters.";
    else if (form.subject.trim().length > 100) next.subject = "Subject must be at most 100 characters.";
    if (!form.description.trim()) next.description = "Description is required.";
    else if (form.description.trim().length < 5) next.description = "Description must be at least 5 characters.";
    else if (form.description.trim().length > 1000) next.description = "Description must be at most 1000 characters.";
    if (!form.category_id) next.category_id = "Category is required.";
    if (!form.priority) next.priority = "Priority is required.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const ticket = await apiFetch<Ticket>("/api/v1/tickets", {
        method: "POST",
        body: JSON.stringify({
          subject: form.subject.trim(),
          description: form.description.trim(),
          category_id: form.category_id,
          priority: form.priority,
        }),
      });
      notify("success", `Ticket ${ticket.display_id} created.`);
      router.push(`/tickets/${ticket.id}`);
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Failed to create ticket.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader title="Create Ticket" description="Describe the issue so the support team can help quickly." />
      <Card className="max-w-3xl">
        <CardContent className="p-6">
          <form onSubmit={onSubmit} className="space-y-5" noValidate>
            <Input
              label="Subject"
              name="subject"
              required
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="Brief summary of the issue"
              error={errors.subject}
              maxLength={100}
            />
            <Textarea
              label="Description"
              name="description"
              required
              rows={6}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Include what happened, what you expected, and any useful details."
              error={errors.description}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <Select
                label="Category"
                name="category_id"
                required
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                error={errors.category_id}
                disabled={loadingCats}
              >
                <option value="">{loadingCats ? "Loading categories..." : "Select a category"}</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
              <Select
                label="Priority"
                name="priority"
                required
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                error={errors.priority}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </Select>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <Button type="submit" loading={submitting}>Create ticket</Button>
              <Link href="/tickets"><Button type="button" variant="secondary">Cancel</Button></Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
