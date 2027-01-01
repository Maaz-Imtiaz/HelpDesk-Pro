import type { Role, TicketPriority, TicketStatus } from "@/lib/constants";

export type { Role, TicketPriority, TicketStatus };

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Ticket {
  id: string;
  ticket_number: number;
  display_id: string;
  subject: string;
  description: string;
  category_id: string;
  category?: Pick<Category, "id" | "name" | "is_active"> | null;
  priority: TicketPriority;
  status: TicketStatus;
  created_by: string;
  requester?: Pick<Profile, "id" | "full_name" | "email" | "role"> | null;
  assigned_to: string | null;
  assignee?: Pick<Profile, "id" | "full_name" | "email" | "role"> | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  closed_at: string | null;
  deleted_at: string | null;
}

export interface Comment {
  id: string;
  ticket_id: string;
  author_id: string;
  author?: Pick<Profile, "id" | "full_name" | "email" | "role"> | null;
  body: string;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  ticket_id: string;
  actor_id: string | null;
  actor?: Pick<Profile, "id" | "full_name" | "email" | "role"> | null;
  action: string;
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  created_at: string;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown[];
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiErrorBody;

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SessionPayload {
  access_token: string;
  refresh_token: string;
  expires_at: number | null;
  expires_in: number | null;
  token_type: string;
  user: Profile;
}
