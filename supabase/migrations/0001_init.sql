-- HelpDesk Pro initial schema
-- Extensions
create extension if not exists pgcrypto;

-- Helper: updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- PROFILES (linked to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 2 and 80),
  email text not null unique,
  role text not null check (role in ('Admin', 'Support Agent', 'Employee')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles(role);
create index if not exists profiles_is_active_idx on public.profiles(is_active);

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- CATEGORIES
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 40),
  description text check (description is null or char_length(description) <= 200),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists categories_name_unique_ci on public.categories (lower(trim(name)));
create index if not exists categories_is_active_idx on public.categories(is_active);

create trigger categories_set_updated_at
before update on public.categories
for each row execute function public.set_updated_at();

-- TICKETS
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_number bigint generated always as identity unique,
  subject text not null check (char_length(trim(subject)) between 5 and 100),
  description text not null check (char_length(trim(description)) between 10 and 1000),
  category_id uuid not null references public.categories(id),
  priority text not null check (priority in ('Low', 'Medium', 'High', 'Critical')),
  status text not null default 'Open' check (status in ('Open', 'In Progress', 'Resolved', 'Closed')),
  created_by uuid not null references public.profiles(id),
  assigned_to uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz,
  closed_at timestamptz,
  deleted_at timestamptz
);

create index if not exists tickets_status_idx on public.tickets(status);
create index if not exists tickets_priority_idx on public.tickets(priority);
create index if not exists tickets_category_id_idx on public.tickets(category_id);
create index if not exists tickets_assigned_to_idx on public.tickets(assigned_to);
create index if not exists tickets_created_by_idx on public.tickets(created_by);
create index if not exists tickets_created_at_idx on public.tickets(created_at desc);
create index if not exists tickets_updated_at_idx on public.tickets(updated_at desc);
create index if not exists tickets_deleted_at_idx on public.tickets(deleted_at);

create trigger tickets_set_updated_at
before update on public.tickets
for each row execute function public.set_updated_at();

-- COMMENTS
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  body text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists comments_ticket_id_idx on public.comments(ticket_id);
create index if not exists comments_created_at_idx on public.comments(created_at);

-- ACTIVITY LOGS (append-only by convention)
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  actor_id uuid references public.profiles(id),
  action text not null,
  old_value jsonb,
  new_value jsonb,
  created_at timestamptz not null default now()
);

create index if not exists activity_logs_ticket_id_idx on public.activity_logs(ticket_id);
create index if not exists activity_logs_created_at_idx on public.activity_logs(created_at);

-- =========================
-- RLS
-- =========================
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.tickets enable row level security;
alter table public.comments enable row level security;
alter table public.activity_logs enable row level security;

-- Helper functions for policies (SECURITY DEFINER to read profiles safely)
create or replace function public.current_profile_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and is_active = true;
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(select 1 from public.profiles where id = auth.uid() and is_active = true);
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(select 1 from public.profiles where id = auth.uid() and is_active = true and role = 'Admin');
$$;

create or replace function public.is_agent()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(select 1 from public.profiles where id = auth.uid() and is_active = true and role = 'Support Agent');
$$;

create or replace function public.is_employee()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(select 1 from public.profiles where id = auth.uid() and is_active = true and role = 'Employee');
$$;

-- PROFILES policies
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
for select
using (public.is_admin() or (public.is_active_user() and id = auth.uid()));

drop policy if exists "profiles_select_agent_assigned_context" on public.profiles;
create policy "profiles_select_agent_assigned_context" on public.profiles
for select
using (
  public.is_active_user() and (
    -- allow reading basic profiles of users involved in tickets visible to caller
    public.is_admin()
    or id = auth.uid()
    or exists (
      select 1 from public.tickets t
      where t.deleted_at is null and (
        (public.is_agent() and t.assigned_to = auth.uid() and (t.created_by = profiles.id or t.assigned_to = profiles.id))
        or (public.is_employee() and t.created_by = auth.uid() and (t.created_by = profiles.id or t.assigned_to = profiles.id))
      )
    )
  )
);

-- Note: insert/update/delete on profiles done via server admin client after authz checks.
drop policy if exists "profiles_admin_insert" on public.profiles;
create policy "profiles_admin_insert" on public.profiles
for insert
with check (public.is_admin());

drop policy if exists "profiles_admin_update" on public.profiles;
create policy "profiles_admin_update" on public.profiles
for update
using (public.is_admin())
with check (public.is_admin());

-- CATEGORIES policies
drop policy if exists "categories_select_authenticated" on public.categories;
create policy "categories_select_authenticated" on public.categories
for select
using (public.is_active_user());

drop policy if exists "categories_admin_insert" on public.categories;
create policy "categories_admin_insert" on public.categories
for insert
with check (public.is_admin());

drop policy if exists "categories_admin_update" on public.categories;
create policy "categories_admin_update" on public.categories
for update
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "categories_admin_delete" on public.categories;
create policy "categories_admin_delete" on public.categories
for delete
using (public.is_admin());

-- TICKETS policies
drop policy if exists "tickets_select_scoped" on public.tickets;
create policy "tickets_select_scoped" on public.tickets
for select
using (
  public.is_active_user() and deleted_at is null and (
    public.is_admin()
    or (public.is_agent() and assigned_to = auth.uid())
    or (public.is_employee() and created_by = auth.uid())
  )
);

drop policy if exists "tickets_insert_scoped" on public.tickets;
create policy "tickets_insert_scoped" on public.tickets
for insert
with check (
  public.is_active_user()
  and (public.is_admin() or public.is_employee())
  and created_by = auth.uid()
  and status = 'Open'
  and assigned_to is null
  and deleted_at is null
);

drop policy if exists "tickets_update_scoped" on public.tickets;
create policy "tickets_update_scoped" on public.tickets
for update
using (
  public.is_active_user() and deleted_at is null and (
    public.is_admin()
    or (public.is_agent() and assigned_to = auth.uid())
  )
)
with check (
  public.is_active_user() and (
    public.is_admin()
    or (public.is_agent() and assigned_to = auth.uid())
  )
);

-- no hard delete policy for tickets (soft delete via update by admin)

-- COMMENTS policies
drop policy if exists "comments_select_scoped" on public.comments;
create policy "comments_select_scoped" on public.comments
for select
using (
  public.is_active_user() and exists (
    select 1 from public.tickets t
    where t.id = comments.ticket_id and t.deleted_at is null and (
      public.is_admin()
      or (public.is_agent() and t.assigned_to = auth.uid())
      or (public.is_employee() and t.created_by = auth.uid())
    )
  )
);

drop policy if exists "comments_insert_scoped" on public.comments;
create policy "comments_insert_scoped" on public.comments
for insert
with check (
  public.is_active_user()
  and author_id = auth.uid()
  and exists (
    select 1 from public.tickets t
    where t.id = comments.ticket_id
      and t.deleted_at is null
      and t.status in ('Open', 'In Progress')
      and (
        public.is_admin()
        or (public.is_agent() and t.assigned_to = auth.uid())
        or (public.is_employee() and t.created_by = auth.uid())
      )
  )
);

-- ACTIVITY LOGS policies (read-only for visible tickets; inserts via server/admin)
drop policy if exists "activity_select_scoped" on public.activity_logs;
create policy "activity_select_scoped" on public.activity_logs
for select
using (
  public.is_active_user() and exists (
    select 1 from public.tickets t
    where t.id = activity_logs.ticket_id and t.deleted_at is null and (
      public.is_admin()
      or (public.is_agent() and t.assigned_to = auth.uid())
      or (public.is_employee() and t.created_by = auth.uid())
    )
  )
);

drop policy if exists "activity_insert_admin_or_system" on public.activity_logs;
create policy "activity_insert_admin_or_system" on public.activity_logs
for insert
with check (public.is_active_user());

-- No update/delete policies for activity_logs/comments (append-only by API design).

-- Grant usage to authenticated role (RLS governs row access)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.tickets to authenticated;
grant select, insert on public.comments to authenticated;
grant select, insert on public.activity_logs to authenticated;
