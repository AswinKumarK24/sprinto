# Sprinto — Modern Issue & Sprint Management

Sprinto is a production-grade, full-stack **Issue & Sprint Tracker** built with **Next.js (App Router)**, **TypeScript (`strict: true`)**, **Prisma**, **Auth.js v5**, and **Tailwind CSS**. It is engineered to showcase clean Server/Client boundaries, URL-driven state, transactional data integrity, role-based access control (RBAC), and resilient UX patterns.

---

## Key Features

- **Kanban Board & Paginated List Views:** Switch seamlessly between a 5-column Kanban board (with drag-and-drop and keyboard-accessible status transitions via `useOptimistic`) and a sortable, paginated table view.
- **URL-Driven Filtering & Search:** Debounced search (`?q=...`), status, priority, type, sprint, assignee, sort order, view mode, and pagination are all stored in URL `searchParams`—making every view shareable and bookmarkable.
- **Sprint Planning & Lifecycle:** Create planned sprints, enforce a single active sprint per project, and complete sprints with automatic rollover of unfinished issues back to the backlog.
- **Role-Based Access Control (RBAC):** Server-enforced `ADMIN`, `MEMBER`, and `VIEWER` permissions on every project, mutation, and query.
- **Transactional Audit Trail:** Every issue creation, status/priority/assignee change, comment, and sprint transition writes an immutable `ActivityLog` record inside the same database transaction.
- **Authentication & Onboarding:** Email/password authentication via Auth.js v5 (JWT sessions) plus self-service account registration.
- **Resilient UX:** Route-level `loading.tsx` skeletons, `error.tsx` recovery boundaries, custom `not-found.tsx` pages, dark mode (`next-themes`), and toast notifications (`sonner`).

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 15 (App Router, React 19, Server Components & Server Actions) |
| **Language** | TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) |
| **Styling** | Tailwind CSS v4 + accessible UI primitives + `lucide-react` |
| **ORM & Database** | Prisma ORM (SQLite `file:./dev.db` for zero-setup local dev; PostgreSQL-ready) |
| **Validation** | Zod (server env vars, Server Action payloads, and URL `searchParams`) |
| **Authentication** | Auth.js v5 (`next-auth`) with Credentials provider & `bcryptjs` |

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   Default `.env` uses SQLite (`DATABASE_URL="file:./dev.db"`) so no external database server is required locally.

3. **Push schema, generate Prisma Client, and seed data:**
   ```bash
   npx prisma db push
   npx prisma generate
   npm run db:seed
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

### Seeded Accounts (`password: sprinto-dev-123`)
- **Admin:** `alex.rivera@sprinto.dev` (full project, issue, and sprint management)
- **Member:** `maya.chen@sprinto.dev` (create/edit issues and comments; delete own issues)
- **Viewer:** `sam.patel@sprinto.dev` (read-only access)

---

## Architecture Overview

```text
src/
├── app/
│   ├── (auth)/login/          # Linear/Vercel-inspired auth page (Sign in & Sign up)
│   ├── (dashboard)/           # Authenticated shell, RSC pages, loading/error/not-found boundaries
│   └── api/                   # Auth.js route handler & /api/health
├── actions/                   # "use server" mutations returning ActionResult<T>
├── components/
│   ├── ui/                    # Reusable accessible primitives (Button, Dialog, Input, Select, etc.)
│   └── features/              # Leaf-level "use client" components (FilterBar, IssueWorkspace, Forms)
├── lib/
│   ├── auth.ts                # Auth.js v5 config + getCurrentUser / requireUser
│   ├── db.ts                  # Singleton PrismaClient (prevents hot-reload pool exhaustion)
│   ├── env.ts                 # Server-only Zod environment validation
│   ├── permissions.ts         # Pure RBAC policy checks + requireProjectMembership
│   ├── queries/               # Reusable RSC read queries (issues, sprints, projects, activity)
│   └── validations/           # Zod schemas & inferred DTO types shared across client/server
└── middleware.ts              # Edge-safe cookie gate for fast unauthenticated/authenticated redirects
```

### Data & Mutation Flow
1. **Reads:** `page.tsx` Server Components parse and sanitize `searchParams` per-field via `parseIssueFilters`, verify project membership, and query Prisma directly in parallel (`Promise.all`).
2. **Mutations:** Client components invoke typed Server Actions (`createIssue`, `moveIssueStatus`, `updateIssue`, `deleteIssue`, `createSprint`, etc.). Every action:
   - Authenticates via `requireUser()`
   - Authorizes via `requireProjectMembership(...)`
   - Validates input with Zod
   - Executes multi-step writes + `ActivityLog` creation inside `db.$transaction`
   - Maps Zod and Prisma errors (`P2002`, `P2025`, `P2003`) into `{ success: false, error, fieldErrors }`
   - Invalidates affected routes with `revalidatePath`.

---

## Design Trade-Offs (Interview Q&A)

| Decision | Choice Made | Alternative Considered | Rationale |
| :--- | :--- | :--- | :--- |
| **Filter State** | URL `searchParams` + RSC | Zustand / Redux store | Eliminates client/server state drift, enables bookmarkable/shareable URLs, and lets Postgres filter/sort before hydration. |
| **Mutations** | Next.js Server Actions | REST Route Handlers | End-to-end TypeScript safety without manual `fetch` wrappers or API client boilerplate, plus native `revalidatePath` integration. |
| **Client Boundaries** | Leaf-level `'use client'` | Wrapping whole pages in Client Providers | Keeps heavy data-fetching and auth logic on the server, shipping minimal JavaScript to the browser. |
| **Issue Key Generation** | Atomic `issueCounter` increment in `$transaction` | `MAX(number) + 1` query | Prevents duplicate key race conditions under concurrent `createIssue` requests. |
| **Audit Logging** | Synchronous write inside `$transaction` | Outbox / async background queue | Guarantees 100% consistency between state changes and audit history with zero extra infrastructure at moderate write volume. |

---

## Scaling Bottlenecks & Mitigations

1. **Large Kanban Boards (>500 issues per project):**
   - *Bottleneck:* Currently `getProjectIssues` loads up to 200 issues for the Kanban view in one query.
   - *Mitigation:* Add per-column cursor pagination (`Load more` per status column) or default the board to the active sprint (`sprintId=active`) and virtualize long columns.
2. **Database Connection Limits in Serverless Environments:**
   - *Bottleneck:* Serverless functions can exhaust Postgres `max_connections` under traffic spikes.
   - *Mitigation:* Place **PgBouncer** (or Prisma Accelerate) in front of PostgreSQL and keep `src/lib/db.ts` as a singleton.
3. **Synchronous `ActivityLog` Writes on High-Throughput Projects:**
   - *Bottleneck:* Writing `ActivityLog` rows inside the mutation transaction adds write latency and lock duration.
   - *Mitigation:* Move audit logging and outbound webhooks to an **async job queue** (e.g., BullMQ / Inngest / SQS) triggered via a transactional outbox.
4. **Search Performance (`LIKE / contains`):**
   - *Bottleneck:* Substring `contains` queries degrade on large `Issue` tables.
   - *Mitigation:* In PostgreSQL, add a `GIN` trigram index (`pg_trgm`) or full-text `tsvector` index on `(title, description, key)`.
