# HelpDesk Pro

HelpDesk Pro is a QA training IT support desk application with real persistent data, real REST APIs, role-based authorization, interactive Swagger documentation, and seeded demo data. It is designed for practicing manual and API QA across authentication, ticket workflows, user/category management, dashboards, and reporting.

## Main features and roles

- **Admin**: full access to all tickets, users, categories, dashboards, reports, CSV export, assignment, and soft deletion.
- **Support Agent**: views assigned tickets and tickets they can access, edits assigned tickets, changes valid statuses, posts comments, and views the activity timeline.
- **Employee**: creates tickets, views their own tickets, edits their own Open/In Progress tickets, and posts comments while tickets are Open/In Progress.

Core capabilities:

- Supabase Auth login with server-side token verification (`getUser`) and profile role resolution.
- Tickets with `HDP-####` display IDs, filters, sorting, pagination, soft deletion, status transitions, assignment, comments, and activity logs.
- Admin user and category management with self-protection rules and safe category deactivation.
- Role-scoped dashboard summary with charts and recent tickets.
- Admin reports with aggregation, filters, and CSV export.
- OpenAPI 3.1 specification at `/openapi.yaml` and Swagger UI at `/api-docs`.
- Candidate QA assignment at `docs/QA_ASSIGNMENT.md`.

## Technology stack

- Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4
- `@supabase/supabase-js`, `@supabase/ssr`, Supabase Auth and PostgreSQL with RLS
- Zod validation, `lucide-react`, Recharts, `swagger-ui-react`
- Vercel-ready Node.js runtime; no static export
- `dev` and `build` run with `--webpack` to avoid a known Turbopack bug with `swagger-ui-react` / ApiDOM OpenAPI 3.1 (`OpenApi3_1Element.refract is not a function`)

## Prerequisites

- Node.js 20 or newer and npm
- A Supabase project (free tier is sufficient)
- Git and a GitHub repository
- Optional: Vercel account for deployment, Postman or curl for API testing

## Create a Supabase project

1. Sign in at [supabase.com](https://supabase.com) and create a new project.
2. Wait until the project is active.
3. In **Project Settings → API**, copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **Publishable key** (or anon key for older projects) → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - **Secret key** (or service_role key for older projects) → `SUPABASE_SECRET_KEY`
4. In **Authentication → Providers**, ensure Email sign-in is enabled. For the demo seed script, disable email confirmation or confirm seeded users via the Admin API (the seed script creates users with `email_confirm: true`).
5. In **SQL Editor**, run `supabase/migrations/0001_init.sql` (see below).

## Configure environment variables locally

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in the values from your Supabase project:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
SUPABASE_SECRET_KEY=your-secret-key
```

`SUPABASE_SECRET_KEY` bypasses Row Level Security and must never be exposed to the browser or prefixed with `NEXT_PUBLIC_`. `.env.local` is gitignored.

## Run database migrations

The single migration is `supabase/migrations/0001_init.sql`. Run it with either method:

**Option A — Supabase SQL Editor**

1. Open your Supabase project → **SQL Editor** → **New query**.
2. Paste the full contents of `supabase/migrations/0001_init.sql`.
3. Click **Run**.

This creates `profiles`, `categories`, `tickets`, `comments`, and `activity_logs`, plus indexes, constraints, updated-at triggers, helper functions, and RLS policies.

**Option B — Supabase CLI (optional)**

```bash
supabase link --project-ref your-project-ref
supabase db push
```

## Seed demo users and records

Install dependencies first:

```bash
npm install
```

Then run the idempotent seed script:

```bash
npm run seed
```

The script creates or updates:

- Demo accounts (all initially use password `HelpDeskPro@2027`):
  - `admin@helpdeskpro.test` — Admin
  - `agent@helpdeskpro.test`, `agent2@helpdeskpro.test`, `agent3@helpdeskpro.test` — Support Agent
  - `employee@helpdeskpro.test`, `employee2@helpdeskpro.test`, `employee3@helpdeskpro.test`, `employee4@helpdeskpro.test` — Employee
- 6 categories, 20 tickets, 26 comments, and ticket activity logs.

Re-running `npm run seed` does not duplicate tickets and does **not** overwrite existing user passwords. If you intentionally want to reset demo account passwords back to `HelpDeskPro@2027`:

```bash
RESET_PASSWORDS=true npm run seed
```

## Run the project locally

```bash
npm run dev
```

Open `http://localhost:3000`. You will be redirected to `/login`. Sign in with one of the demo accounts above.

Other scripts:

```bash
npm run lint
npm run typecheck
npm run build
npm run start
```

## Open Swagger UI

After the app is running, open `http://localhost:3000/api-docs`. The raw OpenAPI 3.1 document is served at `http://localhost:3000/openapi.yaml`.

To call authenticated endpoints from Swagger UI:

1. `POST /api/v1/auth/login` with a demo email and password.
2. Copy `data.access_token` from the response.
3. Click **Authorize** and paste the token into the Bearer field.
4. Try `GET /api/v1/auth/me` or `GET /api/v1/tickets`.

All responses use `{ "success": true, "data": ..., "meta": ... }` or `{ "success": false, "error": { "code", "message", "details" } }`.

## Test APIs in Postman

1. Create a POST request to `http://localhost:3000/api/v1/auth/login` with JSON body:
   ```json
   { "email": "admin@helpdeskpro.test", "password": "HelpDeskPro@2027" }
   ```
2. Save `data.access_token` as a Bearer token in your Postman environment.
3. Call other endpoints with `Authorization: Bearer <token>`, for example:
   - `GET /api/v1/health` (public)
   - `GET /api/v1/auth/me`
   - `GET /api/v1/tickets?status=Open&page=1&limit=10`
   - `POST /api/v1/tickets`
   - `PATCH /api/v1/tickets/:id/status`
   - `GET /api/v1/reports/export.csv`
4. Validate status codes: `200`/`201` success, `400` validation, `401` missing/invalid token, `403` wrong role, `404` unknown record, `409` duplicate email/category.

See `docs/QA_ASSIGNMENT.md` for structured candidate test scenarios.

## Deploy to Vercel

1. Commit the project to Git and push it to GitHub. Ensure `.env.local` and `/private/` are **not** committed.
2. In [Vercel](https://vercel.com), choose **Add New → Project** and import the GitHub repository.
3. Vercel detects Next.js automatically. Do **not** set a static export; the build command `npm run build` and standard Next.js Route Handlers are required.
4. Under **Project Settings → Environment Variables**, add the three variables below to **Production** and, if you use Preview Deployments, to **Preview**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY` (server-only)
5. Click **Deploy**.

**Preview environments:** Preview Deployments are not automatically isolated. Unless you create a separate Supabase project for Preview and point Preview env vars at it, Preview and Production will share the same Supabase database. Do not assume Preview has isolated data.

## Verify the deployed application

1. Open `/login` and sign in with a demo account.
2. Open `/dashboard` and confirm charts and recent tickets load.
3. Open `/api/v1/health` and confirm `{ "success": true, ... }`.
4. Open `/api-docs`, run `POST /api/v1/auth/login`, authorize with the returned Bearer token, and call `GET /api/v1/auth/me`.
5. Trigger a GET endpoint that reads from Supabase (for example `/api/v1/tickets`) to confirm Vercel can reach the database.

Do not include Vercel deployment tokens or any private credentials in the repository.

## Reset demo data safely

There is no public reset endpoint. To reset safely in a **dedicated training/demo Supabase project**:

1. Run the migration again if tables are missing, or truncate training tables in the Supabase SQL Editor:
   ```sql
   TRUNCATE TABLE activity_logs, comments, tickets, categories RESTART IDENTITY CASCADE;
   ```
   Do not truncate `auth.users` or `profiles` if you want to keep existing user IDs and logins.
2. Run `npm run seed` (add `RESET_PASSWORDS=true npm run seed` only if you also want demo passwords reset).
3. If you accidentally created non-demo data and want a full clean project, create a new Supabase project, run the migration, and seed it instead of deleting data from a shared project.

Never run destructive reset SQL against a project containing real user data.

## Security notes

- `SUPABASE_SECRET_KEY` bypasses RLS. It is used only in server-side route handlers and seed scripts and must never be exposed in client code, OpenAPI examples, or logs.
- The demo credentials in this repository are intentionally fake training accounts for `*.test` domains. Replace or remove them before any non-training use.
- Authentication is verified on the server with Supabase `getUser`; role and ownership checks are enforced in API routes and backed by SQL RLS policies.
- No real personal data, access tokens, or private keys should be committed. `.env.example` contains placeholders only.
- Session tokens are persisted in browser storage for the training SPA and sent as Bearer tokens to `/api/v1`; expired access tokens are refreshed via `POST /api/v1/auth/refresh` before clearing the session and returning to `/login`. Use HTTPS in production (Vercel provides it by default).
