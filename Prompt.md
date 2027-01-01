# HelpDesk Pro — Complete Build Prompt

> **Purpose:** Use this document as the single source of truth for an AI coding agent to design, implement, test, document, and prepare HelpDesk Pro for deployment on Vercel.
>
> **Product:** A beginner-friendly IT Service Desk / Support Ticket Management System for QA training.
>
> **Target QA level:** Beginner — Manual Testing + Basic API Testing.
>
> **Important:** Build a genuinely working application, not just a static mockup. The UI should be simple and polished, and the application must use real REST API routes and a persistent database so a trainee can test it through the browser, Swagger UI, and Postman.

---

# 1. Your role and overall objective

Act as a senior full-stack engineer, product designer, database designer, and QA-minded developer.

Build **HelpDesk Pro**, a small but realistic internal IT support application. Employees submit support tickets. Support agents work on assigned tickets. Administrators manage users, categories, assignments, and reports.

The application is being built primarily so an instructor can give a beginner QA candidate a realistic product to test. The candidate should be able to practice:

- Understanding a business workflow.
- Exploring a web application.
- Writing and executing manual test cases.
- Testing forms, tables, filters, sorting, and pagination.
- Testing role-based access.
- Testing REST APIs with Swagger UI and Postman.
- Validating API request payloads, response bodies, status codes, and error handling.
- Reporting defects with clear reproduction steps.

## Build priorities

1. **Easy UX:** Make the application intuitive for someone using it for the first time.
2. **Easy maintenance:** Keep components, API handlers, validation, and database code organized and understandable.
3. **Vercel-first deployment:** The entire application must deploy as one Next.js project on Vercel.
4. **Real functionality:** CRUD operations, authentication, authorization, filtering, reporting, and persistence must work.
5. **Testability:** Every important workflow must be observable and testable through the UI and documented APIs.
6. **No unnecessary complexity:** Do not add features that are not required by this document.

Do not stop after producing a plan or mockup. Implement the application end-to-end. If a repository already exists, inspect it first and preserve useful existing work. If it is empty, initialize the project. Make reasonable decisions without asking the user questions unless a required secret or external account action is genuinely unavailable.

---

# 2. Product overview

## Product name

**HelpDesk Pro**

## Tagline

**Manage requests. Resolve issues. Keep everyone connected.**

## Business scenario

A medium-sized company uses HelpDesk Pro to manage internal IT support requests. Employees report issues with laptops, software, network access, email, and user accounts. Support agents work on assigned tickets and update their progress. An administrator oversees users, ticket categories, and reports.

## User roles

There are exactly three application roles:

| Role | Main purpose | Permissions summary |
|---|---|---|
| Admin | Manage the support operation | View all tickets; manage users and categories; assign tickets; update ticket status; add comments; view reports; soft-delete tickets. |
| Support Agent | Resolve assigned requests | View tickets assigned to them; update permitted ticket fields and status; add comments; view their workload. |
| Employee | Request IT help | Create tickets; view their own tickets; view ticket activity; add comments while a ticket is active. |

A user must never be able to gain permissions by changing frontend code, modifying a request, or calling an API directly. Enforce authorization in server-side API handlers and use database Row Level Security (RLS) as an additional security layer where practical.

## Product scope

Build these seven modules:

1. Authentication and role management.
2. Dashboard.
3. Ticket management.
4. User and assignment management.
5. Comments and activity history.
6. Category management.
7. Reports.

Do not add payments, public registration, live chat, email notifications, file uploads, external integrations, or real-time collaboration. These are outside the scope of this training project.

---

# 3. Technology stack and deployment architecture

## Required stack

Use the following stack unless a package has a current compatibility issue. Choose current stable releases that work together and are supported by Vercel. Do not install unnecessary libraries.

| Layer | Technology |
|---|---|
| Full-stack framework | Next.js App Router |
| Language | TypeScript |
| UI | React |
| Styling | Tailwind CSS |
| Icons | lucide-react |
| Charts | Recharts, only for the few dashboard/report charts required |
| Form validation | Zod |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL |
| Database/API client | `@supabase/supabase-js` and, where useful, `@supabase/ssr` |
| API | Next.js Route Handlers under `app/api/v1/` |
| API documentation | OpenAPI 3.1 + Swagger UI |
| Hosting | Vercel |

Use the Next.js App Router. Next.js Route Handlers are the backend API. Do not create a separate always-running Express server. Vercel should host the frontend and API routes in the same project.

## Deployment architecture

```text
Browser
  |
  | Next.js pages / React UI
  |
  +------ Supabase Auth (sign-in and session)
  |
  +------ HTTPS requests with Bearer access token
              |
              v
       Next.js API Route Handlers
       /api/v1/*  (Vercel server-side functions)
              |
              +------ Verify token and user status
              +------ Enforce role permissions
              +------ Validate request with Zod
              +------ Read/write PostgreSQL
              |
              v
       Supabase PostgreSQL

Swagger UI: /api-docs
OpenAPI file: /openapi.yaml
```

## Supabase access and security rules

- Use a Supabase **publishable key** in the browser. It is public by design and must be protected by proper RLS policies.
- Use a Supabase **secret key only on the server** for privileged administrative operations, such as creating or deactivating Supabase Auth users.
- Never expose the Supabase secret key in a `NEXT_PUBLIC_` variable, client component, browser bundle, Git repository, or API response.
- Never hardcode credentials or tokens.
- Validate every bearer token on the server using Supabase Auth (for example, `auth.getUser(accessToken)`). Do not trust user IDs, roles, or email addresses sent in a request body.
- Resolve the user's role and active status from the database after token verification.
- Centralize authentication and authorization helpers. Every protected API route must use them.
- Use RLS on application tables. Prefer caller-scoped Supabase clients that carry the verified user's access token for ordinary data access. For operations that require a secret-key client, first verify the caller and enforce the role in server code. The secret key bypasses RLS, so never use it as a substitute for authorization.
- Do not allow the browser to access the database directly for business operations. The browser should call the application's `/api/v1` endpoints. Supabase Auth may be used in the browser for session persistence if needed.

## Environment variables

Create `.env.example` with these variable names and explanations. Do not place real values in it.

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
```

Use the current Supabase publishable/secret key format where available. If a Supabase project still exposes legacy `anon` / `service_role` keys, document that they are legacy equivalents, but prefer the new key types for a new project.

The application must fail with a clear, developer-friendly configuration error when a required environment variable is missing. Never print secret values in logs.

---

# 4. UX and visual design requirements

The UX must be very easy to understand. This is an internal business application, not a marketing website.

## Design direction

Create a clean, modern, calm SaaS dashboard inspired by well-designed support and project-management tools.

- Primary background: very light cool grey / off-white.
- Main surfaces: white cards with subtle borders.
- Primary accent: medium blue.
- Text: dark navy / charcoal.
- Secondary text: muted grey.
- Status and priority colors should be consistent and accessible.
- Use a restrained palette. Do not use excessive gradients, glassmorphism, glowing effects, animated backgrounds, or decorative illustrations.
- Use a readable font such as Inter or the default modern system sans-serif.
- Use consistent spacing, border radii, button sizes, input heights, and table row spacing.
- Use Lucide icons consistently. Do not use emoji as interface icons.
- Add subtle hover/focus states. Keep animations minimal and respect reduced-motion preferences.

## Main application shell

After login, show a shared application shell:

**Left sidebar**
- HelpDesk Pro logo / wordmark.
- Dashboard.
- Tickets.
- Users (Admin only).
- Categories (Admin only).
- Reports (Admin only).
- A small signed-in user section at the bottom with name, role, and logout action.
- On small screens, collapse the sidebar into a mobile navigation drawer.

**Top bar**
- Current page title and short contextual description.
- Breadcrumb where helpful.
- A clear primary action when relevant (for example, “Create Ticket”).
- Profile/avatar menu with user name, role, and logout.

**Main content**
- Use a consistent max-width content region and responsive padding.
- Avoid overcrowding. Keep tables readable and forms short.
- Use page-level loading states and empty states.

## UX behavior requirements

Every interactive control must work. Do not create decorative buttons, fake links, or controls that do nothing.

Implement:

- Clear page titles and short helper text.
- Explicit labels for every form field.
- Required-field indicators.
- Inline validation errors beside the relevant field.
- Helpful success and error toast notifications.
- Loading states on buttons during requests to prevent accidental duplicate submissions.
- Disabled states while a form is submitting.
- Confirmation dialog before destructive actions such as deleting a ticket or deactivating a user/category.
- Empty states that explain what the user can do next.
- Error states with a retry action where appropriate.
- Responsive layouts for desktop, tablet, and mobile.
- Accessible keyboard focus indicators, semantic labels, and sensible contrast.
- Do not use browser `alert()` or `prompt()` for normal application interactions.

## Required page routes

Use these routes or an equally clear equivalent:

| Route | Page |
|---|---|
| `/login` | Login page |
| `/dashboard` | Role-based dashboard |
| `/tickets` | Ticket list |
| `/tickets/new` | Create ticket |
| `/tickets/[id]` | Ticket detail |
| `/users` | User management (Admin only) |
| `/categories` | Category management (Admin only) |
| `/reports` | Reports (Admin only) |
| `/api-docs` | Swagger UI |

Redirect unauthenticated users to `/login`. Redirect authenticated users away from `/login` to `/dashboard`. If a user manually opens a page they are not permitted to use, show a friendly “Access denied” page or redirect them to their dashboard. API authorization must still be enforced independently.

---

# 5. Module requirements

## Module 1 — Authentication and role management

### Login page

Keep the login screen simple and professional:

- HelpDesk Pro logo and tagline.
- Email input.
- Password input.
- Show/hide password control.
- Sign In button.
- Inline validation.
- Generic invalid-credentials message that does not reveal whether an email exists.
- Loading state while signing in.
- A small note that this is a QA training demo.

Do not implement public self-registration.

### Authentication behavior

- Use Supabase Auth email/password authentication.
- Provide a documented API login endpoint so the same flow can be tested in Postman.
- Persist the authenticated session safely using Supabase's supported client session behavior.
- Attach the current access token as `Authorization: Bearer <token>` to protected API requests.
- On refresh, restore the session and verify the user's profile/active status.
- If a token is invalid or expired and cannot be refreshed, clear the session and return the user to `/login`.
- If a user is inactive, do not allow access even if a valid Auth session exists.
- Logout must clear the local session.

### Demo accounts

Create the following demo roles using a repeatable seed script. The seed script must be idempotent and safe to run again. Create users through the Supabase Auth Admin API from a server-side/local script, then create matching profile rows.

Use these demo identities unless the instructor changes them:

| Role | Email | Initial demo password |
|---|---|---|
| Admin | `admin@helpdeskpro.test` | `HelpDeskPro@2027` |
| Support Agent | `agent@helpdeskpro.test` | `HelpDeskPro@2027` |
| Employee | `employee@helpdeskpro.test` | `HelpDeskPro@2027` |

These are fake training credentials. Clearly document that the instructor must change them before using the project for anything other than a disposable demo. Do not use any real personal email address.

Seed at least three Support Agents and four Employees in total so assignment and filtering can be tested. The table above only needs to list the primary login account for each role; include the additional demo accounts in the private setup documentation or seed script output.

### Role behavior

- Admin: full access to all application modules.
- Support Agent: dashboard, assigned tickets, ticket details, comments, and categories read-only as needed for ticket context. No user management, category management, or reports.
- Employee: dashboard, create ticket, own ticket list/details, and comments on their own active tickets. No user management, category management, assignment management, or reports.

## Module 2 — Dashboard

The dashboard must change based on the signed-in user's role.

### Admin dashboard

Show summary cards:
- Total active tickets.
- Open tickets.
- In Progress tickets.
- Resolved tickets.
- Critical-priority tickets.

Also show:
- Tickets by status chart.
- Tickets by priority chart.
- Recent tickets table.
- A clear “View all tickets” action.

### Support Agent dashboard

Show:
- Tickets assigned to the current agent.
- Assigned Open tickets.
- Assigned In Progress tickets.
- Assigned Resolved tickets.
- A short list of recently updated assigned tickets.

### Employee dashboard

Show:
- My total tickets.
- My Open tickets.
- My In Progress tickets.
- My Resolved / Closed tickets.
- My recent tickets.
- A prominent “Create Ticket” action.

### Dashboard rules

- Counts must be calculated from real database records, not hardcoded values.
- Respect role-based data visibility.
- Counts must update after create, update, assignment, resolve, close, reopen, or soft-delete actions.
- Handle empty datasets without broken charts or `NaN` values.

## Module 3 — Ticket management

This is the core module.

### Ticket fields

| Field | Type | Rules |
|---|---|---|
| Ticket ID | Generated display ID | Unique; display as `HDP-1001`, `HDP-1002`, etc. |
| Subject | Text | Required; 5–100 characters. |
| Description | Textarea | Required; 10–1,000 characters. |
| Category | Dropdown | Required; must reference an active category when creating a ticket. |
| Priority | Dropdown | Required; Low, Medium, High, or Critical. |
| Status | System-managed | Open, In Progress, Resolved, or Closed. |
| Created By | User relation | Set from the authenticated user; never trust a client-supplied creator ID. |
| Assigned To | Agent relation | Optional; only an active Support Agent can be assigned. |
| Created At | Timestamp | Generated by the database/server. |
| Updated At | Timestamp | Updated on every relevant ticket change. |

### Ticket list page

Show a readable table with:
- Ticket ID.
- Subject.
- Category.
- Priority badge.
- Status badge.
- Requester.
- Assigned agent.
- Created date.
- Row action to open details.

Include:
- Search by ticket ID or subject.
- Filter by status.
- Filter by priority.
- Filter by category.
- Filter by assigned agent (Admin only).
- Date range filter (at least created date from/to).
- Sort by created date and updated date.
- Pagination with page number, page size, total count, previous, and next.
- Clear all filters action.
- A no-results state when the current filters return nothing.

Use server-side filtering and pagination through API query parameters. Do not load every record and filter only in the browser.

### Create ticket page/form

Employees can create tickets for themselves. Admins may also create tickets for their own account for demo/testing purposes. Do not expose a requester override in the first version.

Fields:
- Subject.
- Description.
- Category.
- Priority.

On successful creation:
- Save the ticket in PostgreSQL.
- Generate a unique ticket number.
- Set status to `Open`.
- Set created_by to the authenticated user.
- Leave assigned_to empty.
- Create an activity log entry.
- Show a success toast.
- Navigate to the ticket detail page.

### Ticket detail page

Use a clear two-column layout on desktop and one column on mobile.

Main section:
- Ticket ID and subject.
- Description.
- Category, priority, and status.
- Requester and creation date.
- Comments/conversation.
- Activity history timeline.

Side panel:
- Current status.
- Priority.
- Category.
- Assigned agent.
- Created/updated dates.
- Relevant actions for the current role.

Available actions must depend on the role and ticket state. Do not merely hide controls; the API must reject unauthorized calls too.

### Ticket editing

- Admin can edit subject, description, category, and priority on any non-deleted ticket.
- The assigned Support Agent can edit subject, description, and priority only on tickets assigned to them; do not allow them to change requester or category in the first version.
- Employee cannot edit a ticket after submitting it in the first version. Employees can add comments while the ticket is Open or In Progress.
- Record each successful edit in `activity_logs`.

### Ticket deletion

- Only Admin can delete a ticket.
- Implement a **soft delete** using `deleted_at`; do not physically delete ticket records.
- Deleted tickets must not appear in normal list, dashboard, or reports.
- Preserve comments and activity history for audit purposes.
- Ask for confirmation before deletion.

### Ticket status workflow

Use these statuses exactly:

- `Open`
- `In Progress`
- `Resolved`
- `Closed`

Allowed transitions:

| Current status | Next status | Who can perform it |
|---|---|---|
| Open | In Progress | Admin or assigned Agent |
| In Progress | Resolved | Admin or assigned Agent |
| Resolved | Closed | Admin or assigned Agent |
| Resolved | In Progress (reopen) | Admin or assigned Agent |
| Closed | In Progress (reopen) | Admin or assigned Agent |

Rules:
- Employees cannot change status directly.
- An Agent can only change status on a ticket assigned to that Agent.
- Admin can change status on any active ticket.
- Reject all transitions not listed above with HTTP 400 and a clear error message.
- When a ticket is reopened, clear `resolved_at` and `closed_at` as appropriate.
- Update `resolved_at` when status becomes Resolved and `closed_at` when status becomes Closed.
- Every successful status change must create an activity log entry.

## Module 4 — User and assignment management

Admin-only module.

### User list

Show:
- Full name.
- Email.
- Role.
- Active/Inactive status.
- Created date.
- Actions.

Include search by name/email, filter by role, filter by active status, and pagination.

### Create user

Admin can create a Support Agent or Employee. Do not allow the normal UI to create another Admin.

Fields:
- Full name (required, 2–80 characters).
- Email (required, valid email, unique).
- Role (Support Agent or Employee).
- Temporary password (required, minimum 8 characters).

Create the Supabase Auth user through a protected server-side administrative function. Set email confirmation only for the fake demo accounts or according to the project's test setup. Create the profile record. If profile creation fails after Auth user creation, handle cleanup or provide a safe recovery path so no orphaned account is silently left behind.

### Edit/deactivate user

- Admin can update full name and role.
- Admin can activate/deactivate users.
- Do not allow an Admin to deactivate their own account or remove their own Admin role.
- An inactive user must not be able to use protected APIs.
- An inactive Support Agent cannot receive new ticket assignments.
- Show a confirmation dialog before deactivation.
- Do not physically delete users; preserve ticket and activity history.

### Ticket assignment

- Only Admin can assign or reassign a ticket.
- Assignment dropdown must show active Support Agents only.
- An unassigned ticket is valid.
- Assignment must be recorded in `activity_logs`.
- Reject assignment to an inactive user or a user whose role is not Support Agent.
- The agent should see the ticket in their dashboard and assigned ticket list after assignment.

## Module 5 — Comments and activity history

### Comments

- Show comments in chronological order (oldest first) or newest first consistently.
- Each comment displays author name, role, timestamp, and message.
- Comment body is required and must contain 1–1,000 non-whitespace characters.
- Do not accept whitespace-only comments.
- Escape/render comment text safely. Do not render raw HTML from users.
- Admin can comment on any active ticket.
- Agent can comment only on tickets assigned to them.
- Employee can comment only on their own ticket.
- Comments are allowed only while status is `Open` or `In Progress`.
- Comments are blocked when status is `Resolved` or `Closed` until an Admin/assigned Agent reopens the ticket.
- Comments cannot be edited or deleted in the first version.

### Activity history

Automatically log:
- Ticket created.
- Ticket details updated.
- Ticket assigned/reassigned/unassigned.
- Status changed/reopened.
- Ticket soft-deleted.

Each activity entry should include:
- Ticket ID.
- Actor.
- Action type.
- Previous value, where relevant.
- New value, where relevant.
- Timestamp.

Display a simple, readable timeline. Do not allow users to edit activity log records through the UI or public API.

## Module 6 — Category management

Admin-only CRUD-style management.

Default categories:

1. Hardware
2. Software
3. Network
4. Account Access
5. Email
6. Other

Category fields:
- Name (required, 2–40 characters, unique case-insensitively).
- Description (optional, maximum 200 characters).
- Active status.
- Created date.

Features:
- List and search categories.
- Create category.
- Edit category.
- Activate/deactivate category.

Use soft deactivation, not physical deletion. Existing tickets must continue displaying their category even if the category is later deactivated. Deactivated categories must not appear as choices when creating new tickets.

## Module 7 — Reports

Admin-only module.

Build a simple reports page with:

- Tickets by status.
- Tickets by priority.
- Tickets by category.
- Tickets by assigned agent.
- Date range filter.
- Total matching ticket count.
- Export filtered records to CSV.

Rules:
- Reports must be based on real database records.
- Exclude soft-deleted tickets.
- Apply date filters consistently to both on-screen summaries and CSV export.
- Handle zero-result reports gracefully.
- Escape CSV fields correctly, including commas, quotation marks, and line breaks.
- Do not export passwords, tokens, private secrets, or unnecessary personal information.

---

# 6. Business rules — source of truth

Implement these rules in the server/API layer and reflect them in the UI. The frontend must not be the only enforcement point.

| ID | Rule |
|---|---|
| BR-01 | Ticket subject is required and must contain 5–100 characters after trimming. |
| BR-02 | Ticket description is required and must contain 10–1,000 characters after trimming. |
| BR-03 | Ticket priority must be exactly `Low`, `Medium`, `High`, or `Critical`. |
| BR-04 | New tickets must reference an existing active category. |
| BR-05 | Employees can only read their own tickets. |
| BR-06 | Support Agents can only read tickets assigned to them. |
| BR-07 | Admins can read all non-deleted tickets. |
| BR-08 | Only Admins can create/manage users and categories. |
| BR-09 | Only Admins can assign or reassign tickets. |
| BR-10 | Only active Support Agents can receive assignments. |
| BR-11 | Only Admins can soft-delete tickets. |
| BR-12 | Employees cannot change ticket status. |
| BR-13 | Agents can change status only on tickets assigned to them. |
| BR-14 | Only the status transitions defined in this document are valid. |
| BR-15 | Resolved and Closed tickets cannot receive comments until reopened. |
| BR-16 | Ticket IDs must be generated by the database and must be unique. |
| BR-17 | Dashboard and report totals must match the actual non-deleted records visible to that role. |
| BR-18 | Inactive users cannot access protected APIs. |
| BR-19 | Deactivated categories cannot be selected for new tickets, but remain visible on historical tickets. |
| BR-20 | Search, filters, sorting, pagination, and report export must be consistent with one another. |

---

# 7. Database design

Use Supabase PostgreSQL. Create SQL migrations under `supabase/migrations/`. Use UUID primary keys where appropriate, foreign keys, indexes, timestamps, and check constraints/enums.

## Table 1: `profiles`

Connect each application profile to `auth.users`.

Suggested columns:
- `id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE`
- `full_name TEXT NOT NULL`
- `email TEXT NOT NULL UNIQUE`
- `role TEXT NOT NULL CHECK role IN ('Admin', 'Support Agent', 'Employee')`
- `is_active BOOLEAN NOT NULL DEFAULT TRUE`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`

Email must remain consistent with the associated Auth user. Do not store passwords in this table.

## Table 2: `categories`

Suggested columns:
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `name TEXT NOT NULL`
- `description TEXT`
- `is_active BOOLEAN NOT NULL DEFAULT TRUE`
- `created_by UUID REFERENCES profiles(id)`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`

Add a unique case-insensitive constraint/index for category names.

## Table 3: `tickets`

Suggested columns:
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `ticket_number BIGINT GENERATED BY DEFAULT AS IDENTITY UNIQUE`
- `subject TEXT NOT NULL`
- `description TEXT NOT NULL`
- `category_id UUID NOT NULL REFERENCES categories(id)`
- `priority TEXT NOT NULL CHECK priority IN ('Low', 'Medium', 'High', 'Critical')`
- `status TEXT NOT NULL DEFAULT 'Open' CHECK status IN ('Open', 'In Progress', 'Resolved', 'Closed')`
- `created_by UUID NOT NULL REFERENCES profiles(id)`
- `assigned_to UUID REFERENCES profiles(id)`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `resolved_at TIMESTAMPTZ`
- `closed_at TIMESTAMPTZ`
- `deleted_at TIMESTAMPTZ`

Generate the human-readable ID in the API response/UI as `HDP-` plus the numeric `ticket_number`, padded to at least four digits. Never accept `ticket_number`, `created_by`, `created_at`, or `deleted_at` from an untrusted client request.

## Table 4: `comments`

Suggested columns:
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `ticket_id UUID NOT NULL REFERENCES tickets(id)`
- `author_id UUID NOT NULL REFERENCES profiles(id)`
- `body TEXT NOT NULL`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`

## Table 5: `activity_logs`

Suggested columns:
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `ticket_id UUID NOT NULL REFERENCES tickets(id)`
- `actor_id UUID REFERENCES profiles(id)`
- `action TEXT NOT NULL`
- `old_value JSONB`
- `new_value JSONB`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`

Activity logs should be append-only through application behavior. Do not expose update/delete endpoints for this table.

## Database implementation requirements

- Add indexes for common ticket filters: `status`, `priority`, `category_id`, `assigned_to`, `created_by`, `created_at`, and `deleted_at` as appropriate.
- Add indexes for comments by `ticket_id` and activity logs by `ticket_id` / `created_at`.
- Add `updated_at` handling for mutable records.
- Use database constraints where practical in addition to Zod validation.
- Enable RLS on application tables.
- Create clear, least-privilege RLS policies. Ensure that the policy design matches the role access matrix.
- Do not rely on the Supabase secret key to enforce RLS; secret-key access can bypass RLS. Enforce authorization in the server route handlers as described above.
- Provide a complete schema migration and a repeatable seed script.

---

# 8. REST API contract

Base URL:

```text
/api/v1
```

All endpoints except login and health require a valid bearer token unless explicitly stated otherwise.

## Standard response format

Success:

```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

Use `meta` only when useful, such as pagination totals.

Error:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Subject must contain at least 5 characters.",
    "details": []
  }
}
```

Do not leak database internals, stack traces, secret values, or sensitive authentication details in public error responses. Log useful server-side diagnostic information without logging passwords or tokens.

## Required endpoints

### Health and authentication

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | API health check. |
| POST | `/auth/login` | Public | Authenticate email/password and return session tokens plus basic profile. |
| GET | `/auth/me` | Bearer token | Return current user's profile and role. |

For `POST /auth/login`, validate email and password, authenticate through Supabase Auth, check the corresponding profile is active, and return the access token, refresh token, expiry details, and safe user profile. Do not return password hashes or internal Auth metadata. If the profile is inactive, do not grant an application session. Use clear but non-enumerating authentication errors.

### Dashboard

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/dashboard/summary` | Authenticated | Return role-appropriate dashboard counts and chart data. |

### Tickets

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/tickets` | Authenticated | List tickets visible to the current role, with search/filter/sort/pagination. |
| GET | `/tickets/{id}` | Authenticated | Get ticket details if visible to the current user. |
| POST | `/tickets` | Admin or Employee | Create a ticket for the current user. |
| PATCH | `/tickets/{id}` | Admin or assigned Agent | Update allowed ticket fields. |
| DELETE | `/tickets/{id}` | Admin only | Soft-delete a ticket. |
| PATCH | `/tickets/{id}/status` | Admin or assigned Agent | Perform a valid status transition. |
| PATCH | `/tickets/{id}/assign` | Admin only | Assign, reassign, or unassign a Support Agent. |

Supported list query parameters:
- `search`
- `status`
- `priority`
- `categoryId`
- `assignedTo` (Admin only)
- `dateFrom`
- `dateTo`
- `sortBy` (allowlisted values only)
- `sortOrder` (`asc` or `desc`)
- `page` (default 1)
- `limit` (default 10, maximum 100)

Validate all query parameters. Do not concatenate untrusted input into raw SQL. Enforce the caller's data scope before applying filters.

### Comments and activity

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/tickets/{id}/comments` | User who can view ticket | List comments. |
| POST | `/tickets/{id}/comments` | User allowed to comment on ticket | Add a comment. |
| GET | `/tickets/{id}/activity` | User who can view ticket | Read activity timeline. |

### Users

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/users` | Admin only | List and filter users. |
| POST | `/users` | Admin only | Create Employee or Support Agent. |
| PATCH | `/users/{id}` | Admin only | Update name and role under the self-protection rules. |
| PATCH | `/users/{id}/status` | Admin only | Activate/deactivate user. |

User list query parameters:
- `search`
- `role`
- `isActive`
- `page`
- `limit`

Do not implement a public user deletion endpoint. Deactivation is sufficient for this project.

### Categories

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/categories` | Authenticated | List categories; support an `activeOnly` option. |
| POST | `/categories` | Admin only | Create category. |
| PATCH | `/categories/{id}` | Admin only | Update name/description. |
| DELETE | `/categories/{id}` | Admin only | Deactivate category; do not physically delete it. |

### Reports

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/reports/summary` | Admin only | Return filtered report aggregates. |
| GET | `/reports/tickets-by-agent` | Admin only | Return ticket counts by agent. |
| GET | `/reports/export.csv` | Admin only | Export filtered ticket report as CSV. |

Use the same date filter definitions for report summaries and CSV exports.

## Expected HTTP status codes

| Code | Meaning | Typical example |
|---|---|---|
| 200 | OK | Successful GET/PATCH. |
| 201 | Created | Ticket, comment, user, or category created. |
| 400 | Bad Request | Invalid field or invalid status transition. |
| 401 | Unauthorized | Missing, invalid, or expired bearer token. |
| 403 | Forbidden | Authenticated user lacks permission. |
| 404 | Not Found | Record does not exist or is not visible to caller. |
| 409 | Conflict | Duplicate email/category or conflicting operation. |
| 422 | Unprocessable Entity | Optional; use consistently for semantic validation if chosen. |
| 500 | Internal Server Error | Unexpected server failure. |

Use 400 for Zod validation errors unless the implementation consistently chooses 422. Document the decision in OpenAPI and keep it consistent. Use 404 rather than revealing whether another employee's ticket exists.

---

# 9. Swagger / OpenAPI requirements

Create a complete OpenAPI 3.1 specification at:

```text
public/openapi.yaml
```

Serve Swagger UI at:

```text
/api-docs
```

The Swagger page must load the local `/openapi.yaml` file and show all endpoints, methods, query parameters, request bodies, response schemas, example payloads, and expected status codes.

Configure a Bearer JWT security scheme so the trainee can click **Authorize**, paste an access token, and test protected endpoints.

Document:
- Login request and response.
- Bearer authentication.
- Ticket create/update/status/assignment payloads.
- Comments.
- User management.
- Category management.
- Filtering and pagination.
- Report date filters and CSV response.
- Standard success and error response shapes.

Provide realistic example values, but do not include actual Supabase secrets or real user credentials in the OpenAPI file.

Make sure all documented paths match the real route handlers. Do not write documentation for endpoints that do not exist.

---

# 10. Initial demo data and reset capability

The application must not launch with empty tables. Seed enough fake data for a beginner to test search, filters, sorting, pagination, assignment, status changes, dashboards, and reports.

Minimum demo dataset:

| Data | Minimum quantity |
|---|---:|
| Admin | 1 |
| Support Agents | 3 |
| Employees | 4 |
| Categories | 6 |
| Tickets | 20 |
| Comments | 25 |

Seed tickets across:
- All four statuses.
- All four priorities.
- All six categories.
- Assigned and unassigned states.
- Multiple requesters and agents.
- Several different creation dates.

Use realistic, harmless IT support examples, such as:
- Laptop battery draining quickly.
- Cannot connect to office Wi-Fi.
- Email account locked.
- VPN connection failing.
- Required software installation.
- Monitor not detected.
- Password reset request.
- Printer connection issue.

Seed script requirements:
- Idempotent: rerunning it must not create uncontrolled duplicates.
- Do not overwrite existing user passwords without an explicit instructor action.
- Use Supabase Auth Admin functions from a local/server-side script only.
- Use fake data only.
- Document setup and execution in README.

Provide a safe instructor reset procedure for restoring the demo dataset. Do not expose a public reset endpoint in production.

---

# 11. QA training deliverables inside the repository

Create a candidate-facing document:

```text
docs/QA_ASSIGNMENT.md
```

It should explain the business scenario and ask the candidate to:

1. Explore all modules and identify the main workflows.
2. Prepare test scenarios for each module.
3. Write positive, negative, and boundary test cases.
4. Execute test cases and record Pass, Fail, or Blocked.
5. Report defects with title, environment, preconditions, steps, expected result, actual result, severity, priority, and evidence.
6. Test the API through Swagger UI and Postman.
7. Validate authentication, authorization, payload validation, response codes, response bodies, filtering, and pagination.
8. Submit a final test execution summary and Postman collection.

The candidate-facing document must not contain an answer key or reveal deliberate defect locations.

Also create a private instructor notes template under:

```text
private/INSTRUCTOR_NOTES_TEMPLATE.md
```

Add `/private/` to `.gitignore` so private instructor notes are not committed or deployed. The private template may contain a checklist for the instructor to record known defects, expected findings, and grading notes. Do not put private notes into public UI, API responses, README, or candidate documentation.

**Important baseline rule:** The first production build must implement the specified behavior correctly. Do not intentionally introduce defects into the baseline application. The instructor can introduce controlled, non-sensitive training defects later in a separate training release. Never deliberately create a real authorization/data-leak vulnerability in the public deployment.

---

# 12. Validation and error handling

Use Zod schemas for all write payloads and important query parameters.

Frontend validation improves usability, but server-side validation is mandatory.

Validation requirements include:

- Trim strings before validating lengths.
- Reject empty and whitespace-only values.
- Validate enum values exactly.
- Validate UUID parameters.
- Validate email format.
- Enforce unique email and category name constraints.
- Enforce maximum page size.
- Enforce supported sort fields and sort directions.
- Validate date formats and ensure `dateFrom` is not after `dateTo`.
- Reject assignment to inactive or non-Agent users.
- Reject invalid status transitions.
- Reject comments on Resolved/Closed tickets.
- Prevent unauthorized access to records outside the caller's role scope.

Use consistent API errors. The UI should translate API errors into clear messages without exposing technical stack traces.

---

# 13. Non-functional requirements and code quality

- Use TypeScript types for API requests, responses, entities, and roles.
- Use reusable UI components for buttons, badges, inputs, selects, modals, toasts, cards, tables, pagination, loading states, and empty states.
- Keep API route handlers thin. Put shared business logic in service/helper modules.
- Centralize Supabase client creation.
- Centralize `getCurrentUser`, `requireAuth`, `requireRole`, and record-scope checks.
- Avoid duplicate business rules in multiple files where possible.
- Use clear names and beginner-readable code.
- Add comments only where the logic is not self-explanatory.
- Do not use `any` unless there is a documented reason.
- Do not commit `.env`, secret keys, real tokens, or generated private notes.
- Do not store application state only in React memory or browser LocalStorage. Database records must persist across sessions and devices.
- Do not use mock arrays as the live data source after database integration is complete.
- Do not create fake API responses or hardcode dashboard statistics.
- Avoid overengineering, unnecessary design patterns, and excessive abstraction.
- Avoid large client-side bundles where a Server Component or server-side operation is more appropriate.
- Use pagination for lists rather than rendering an unlimited number of records.
- Ensure the application builds successfully with the production build command.

---

# 14. Suggested project structure

Use a structure similar to this. Adjust only when there is a clear implementation reason.

```text
helpdesk-pro/
├── public/
│   └── openapi.yaml
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   └── login/
│   │   │       └── page.tsx
│   │   ├── (app)/
│   │   │   ├── layout.tsx
│   │   │   ├── dashboard/page.tsx
│   │   │   ├── tickets/page.tsx
│   │   │   ├── tickets/new/page.tsx
│   │   │   ├── tickets/[id]/page.tsx
│   │   │   ├── users/page.tsx
│   │   │   ├── categories/page.tsx
│   │   │   └── reports/page.tsx
│   │   ├── api/
│   │   │   └── v1/
│   │   │       ├── health/route.ts
│   │   │       ├── auth/login/route.ts
│   │   │       ├── auth/me/route.ts
│   │   │       ├── dashboard/summary/route.ts
│   │   │       ├── tickets/route.ts
│   │   │       ├── tickets/[id]/route.ts
│   │   │       ├── tickets/[id]/status/route.ts
│   │   │       ├── tickets/[id]/assign/route.ts
│   │   │       ├── tickets/[id]/comments/route.ts
│   │   │       ├── tickets/[id]/activity/route.ts
│   │   │       ├── users/route.ts
│   │   │       ├── users/[id]/route.ts
│   │   │       ├── users/[id]/status/route.ts
│   │   │       ├── categories/route.ts
│   │   │       ├── categories/[id]/route.ts
│   │   │       └── reports/
│   │   ├── api-docs/page.tsx
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   └── globals.css
│   ├── components/
│   │   ├── layout/
│   │   ├── ui/
│   │   ├── tickets/
│   │   ├── dashboard/
│   │   └── shared/
│   ├── lib/
│   │   ├── supabase/
│   │   ├── auth/
│   │   ├── api/
│   │   ├── validation/
│   │   ├── utils/
│   │   └── constants/
│   ├── services/
│   └── types/
├── supabase/
│   └── migrations/
├── scripts/
│   └── seed-demo-data.ts
├── docs/
│   └── QA_ASSIGNMENT.md
├── private/
│   └── INSTRUCTOR_NOTES_TEMPLATE.md
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json
├── next.config.ts
├── README.md
└── Prompt.md
```

Do not create an `api/` folder at the repository root for a separate server. Use Next.js App Router Route Handlers under `src/app/api/`.

---

# 15. Testing the application before handoff

Before declaring the project complete, perform a developer smoke test. Do not claim a test passed unless it was actually run.

## Build checks

- Install dependencies successfully.
- Run linting/type checks if configured.
- Run the production build.
- Fix TypeScript errors and build errors.
- Confirm all required pages load.
- Confirm Swagger UI loads the OpenAPI document.

## Manual smoke-test checklist

### Authentication
- Admin can log in and log out.
- Agent can log in and log out.
- Employee can log in and log out.
- Invalid credentials are rejected.
- Inactive account cannot use protected APIs.
- Refreshing the browser does not unexpectedly lose a valid session.

### Ticket workflow
- Employee creates a valid ticket.
- Ticket appears in the employee's list and dashboard.
- Admin can view the ticket.
- Admin assigns an active Agent.
- Assigned Agent sees the ticket.
- Agent moves it from Open to In Progress.
- Agent resolves it.
- Agent/Admin closes it.
- Admin/assigned Agent can reopen it.
- Invalid transitions are rejected.
- Admin can soft-delete it.
- Deleted ticket no longer appears in normal lists or statistics.

### Access control
- Employee cannot access another employee's ticket.
- Employee cannot access Admin pages or endpoints.
- Agent cannot access another Agent's unassigned ticket.
- Agent cannot manage users/categories or reports.
- Agent cannot update a ticket assigned to someone else.
- Non-Admin cannot soft-delete tickets.
- Direct API requests are protected even if UI controls are bypassed.

### Other modules
- Comments are saved and shown on the correct ticket.
- Comments are blocked on Resolved/Closed tickets.
- Category creation/edit/deactivation works.
- Inactive category is unavailable for new tickets.
- User creation and deactivation work.
- Dashboard counts match the underlying records.
- Report filters and CSV export return matching records.
- Pagination, search, and combined filters work together.

### API smoke test

Use Swagger UI or Postman to test:
- No token → 401 on a protected endpoint.
- Invalid token → 401.
- Valid token with wrong role → 403.
- Valid request → expected success code and response body.
- Invalid payload → 400 (or consistently documented 422).
- Unknown record → 404.
- Duplicate email/category → 409.
- Ticket listing pagination metadata is correct.

---

# 16. README and deployment instructions

Create a complete `README.md` for a beginner developer/instructor. It must explain:

1. What HelpDesk Pro is.
2. Main features and roles.
3. Technology stack.
4. Prerequisites.
5. How to create a Supabase project.
6. How to configure environment variables locally.
7. How to run database migrations.
8. How to seed demo users and records.
9. How to run the project locally.
10. How to open Swagger UI.
11. How to test APIs in Postman.
12. How to deploy the Git repository to Vercel.
13. Which environment variables to add in Vercel for Preview and Production.
14. How to verify the deployed application.
15. How to reset demo data safely.
16. Security notes about demo credentials and the Supabase secret key.

## Vercel deployment requirements

- The project must be detected as a Next.js application by Vercel.
- Use the standard Next.js build command and do not configure a static export, because API Route Handlers are required.
- Do not run a persistent Express server or rely on local disk for database persistence.
- Add the required environment variables in Vercel Project Settings.
- Keep `SUPABASE_SECRET_KEY` server-only.
- Verify that the deployed `/login`, `/dashboard`, `/api/v1/health`, and `/api-docs` routes work.
- Verify that API routes can reach Supabase from the Vercel deployment.
- If using Vercel Preview Deployments, document that they may point at the same Supabase project unless separate Supabase environments are configured. Do not assume Preview has an isolated database.
- Do not include a Vercel deployment token or any private credential in the repository.

---

# 17. Definition of done

The application is complete only when all of the following are true:

- [ ] HelpDesk Pro has a polished, consistent, responsive SaaS-style UX.
- [ ] Login works for all three roles.
- [ ] Role-based navigation and page access work.
- [ ] Server-side authorization protects every API endpoint.
- [ ] Dashboard information comes from real database data.
- [ ] Ticket creation, listing, detail view, editing, status changes, assignment, and soft deletion work.
- [ ] Search, combined filters, sorting, and pagination work.
- [ ] User management works for Admin.
- [ ] Category management works for Admin.
- [ ] Comments and activity history work.
- [ ] Reports and CSV export work.
- [ ] Supabase database schema and seed scripts are included.
- [ ] Demo data is sufficient for meaningful QA practice.
- [ ] All REST endpoints are documented in OpenAPI 3.1.
- [ ] Swagger UI works at `/api-docs` and supports Bearer authorization.
- [ ] Candidate assignment exists at `docs/QA_ASSIGNMENT.md`.
- [ ] Private instructor notes are excluded from Git.
- [ ] `.env.example` exists and contains placeholders only.
- [ ] README contains local setup and Vercel deployment instructions.
- [ ] Production build succeeds.
- [ ] No secrets, passwords, tokens, or real personal data are committed.
- [ ] The baseline application has no intentionally planted defects.

---

# 18. Implementation sequence

Implement in small, verifiable phases. Keep the application runnable after each phase.

## Phase 1 — Project foundation and UI shell

- Initialize Next.js App Router with TypeScript and Tailwind CSS.
- Add the visual design system and reusable UI components.
- Build the login page and authenticated application shell.
- Build responsive navigation and role-aware menu structure.
- Create placeholder page layouts only where needed to establish navigation; replace them with real functionality in later phases.

## Phase 2 — Supabase and authentication

- Configure Supabase clients and environment variables.
- Create database migration for tables, constraints, indexes, and RLS.
- Implement authentication helpers and role resolution.
- Implement login and `/auth/me` API endpoints.
- Add demo-user seeding script.
- Verify each demo role can log in.

## Phase 3 — Tickets and comments

- Implement ticket APIs, server-side validation, authorization, and activity logging.
- Implement ticket list, create, detail, edit, assignment, and status workflows.
- Implement comments and activity timeline.
- Add realistic seed tickets and comments.

## Phase 4 — Users, categories, dashboard, and reports

- Implement Admin user management.
- Implement category management.
- Implement role-specific dashboard data and UI.
- Implement reports, filters, charts, and CSV export.

## Phase 5 — OpenAPI, Swagger, and candidate assignment

- Write the complete OpenAPI file based on the implemented endpoints.
- Build the Swagger UI page.
- Create `docs/QA_ASSIGNMENT.md`.
- Create the private instructor notes template and ignore the private directory in Git.

## Phase 6 — Verification and deployment preparation

- Run all developer smoke tests.
- Fix defects found during implementation.
- Run lint, type-check, and production build.
- Verify local setup from a clean environment using README instructions.
- Prepare Vercel deployment and document every required environment variable.

At the end of each phase, summarize what was implemented, which checks were run, and what remains. Do not state that the application is deployed unless deployment was actually completed and verified.

---

# 19. Final instruction to the AI coding agent

Build HelpDesk Pro according to this document. Treat this file as the product requirements document and implementation contract.

Make practical design decisions that keep the product clean, beginner-friendly, secure, and easy to deploy on Vercel. Prefer working end-to-end functionality over decorative UI. Keep the code understandable for another developer who may need to modify the app with an AI coding assistant.

Do not silently omit modules or endpoints. If a requirement cannot be implemented exactly because of a technical limitation, explain the limitation, implement the closest safe alternative, and document the difference in README.

**The final result must be a working Vercel-ready QA training application with real persistent data, real REST APIs, and interactive Swagger documentation.**

---

# 20. Official documentation references

Use official documentation when implementing or troubleshooting:

- Vercel + Next.js: https://vercel.com/docs/frameworks/full-stack/nextjs
- Vercel Functions: https://vercel.com/docs/functions
- Next.js Route Handlers: https://nextjs.org/docs/app/getting-started/route-handlers
- Supabase JavaScript Auth: https://supabase.com/docs/reference/javascript/auth
- Supabase `getUser`: https://supabase.com/docs/reference/javascript/auth-getuser
- Supabase API keys: https://supabase.com/docs/guides/getting-started/api-keys
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase secure data: https://supabase.com/docs/guides/database/secure-data
- Swagger UI: https://swagger.io/tools/swagger-ui/
- OpenAPI Specification: https://spec.openapis.org/oas/latest.html
