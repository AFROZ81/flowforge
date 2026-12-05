# FlowForge

**Team project management with real-time Kanban, organization workspaces, and collaboration.**
FlowForge is an ASP.NET Core API and React web app for organizing work from workspace to project,
board, column, and work item.

| API | Web app | Production |
| --- | --- | --- |
| ASP.NET Core 10 · EF Core 10 · SQL Server · JWT · SignalR | React 19 · TypeScript · Vite 8 · Tailwind 4 | [flowforge-app.runasp.net](https://flowforge-app.runasp.net) |

**Start locally:** .NET 10 SDK, Node.js 22+, and SQL Server are required. Configure a database and
JWT key, apply migrations, then run the API and frontend:

```powershell
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=<instance>;Database=FlowForgeDb;Trusted_Connection=True;TrustServerCertificate=True;" --project backend/src/FlowForge/FlowForge.API
dotnet user-secrets set "Jwt:Key" "<at least 32 random characters>" --project backend/src/FlowForge/FlowForge.API
dotnet ef database update --project backend/src/FlowForge/FlowForge.Infrastructure --startup-project backend/src/FlowForge/FlowForge.API
dotnet run --project backend/src/FlowForge/FlowForge.API --launch-profile http
```

Create `frontend/.env`:

```ini
VITE_API_URL=http://localhost:5045/api
```

Then in another terminal:

```powershell
npm --prefix frontend install
npm --prefix frontend run dev
```

Open **http://localhost:5173**. API docs: **http://localhost:5045/swagger** (Development only).
Use your own database and secrets; never deploy the local connection string or placeholder JWT key.

**At a glance:** [Features](#what-it-does) · [Architecture](#how-it-is-built) · [Data and access](#data-and-access) · [API](#api-reference) · [Realtime](#realtime) · [Configuration](#configuration) · [Tests](#build-and-test) · [Deploy](#deployment) · [Known limits](#known-limits)

## What it does

| Area | Capability |
| --- | --- |
| Workspaces | Multiple organizations per account, account-first onboarding, authenticated workspace creation, invitations, switching, ownership transfer, archive/restore, and terminal soft delete. |
| Access | Owner, Admin, Member, and Viewer roles; permissions are revalidated against current database membership. |
| Work management | Projects, boards, five default columns, drag-and-drop work items, status/priority, assignments, labels, checklists, attachments, comments, watchers, reminders, and activity history. |
| Dashboards and reports | Role-specific Viewer/Member/Admin/Owner dashboards; work, project, team, label, and productivity reports with XLSX export. |
| Collaboration | Notifications, presence, board roster, organization General chat, unread state, and typing events. |
| Administration | Member/invitation management, filterable audit logs, webhook subscriptions, and signed webhook test delivery. |
| Client | Responsive SPA, keyboard-friendly navigation, command palette, four themes plus system, installable PWA, offline indicator, and local AI work-item drafting. |

AI drafting runs in the browser using Transformers.js; it does not send prompts to a hosted AI API.
The model is downloaded on first use, and a local heuristic fallback is available.

## How it is built

```text
React SPA ── REST / SignalR ── ASP.NET Core API
                                  │ MediatR
                        Application ── Domain
                             ▲
                             │ contracts
                      Infrastructure ── SQL Server
```

The backend uses Clean Architecture, CQRS, and vertical feature slices. Domain has no project
dependencies; Application owns use cases, validation, business rules, and infrastructure contracts;
Infrastructure implements persistence and external services; API is the composition and transport
layer. A request passes through authentication/authorization, MediatR validation, a feature
handler, persistence, and exception mapping. Controllers stay thin.

The frontend is organized by app/router, layouts, routes, shared components, domain features,
stores, libraries, and styles. TanStack Query manages server state; Zustand manages client state.

### Technology

- **Backend:** .NET 10, ASP.NET Core, MediatR 14, EF Core 10, SQL Server, Identity, FluentValidation,
  JWT, Serilog, Swagger, and SignalR.
- **Frontend:** React 19, TypeScript 6, Vite 8, Tailwind 4, TanStack Query/Table, Zustand,
  react-hook-form, Zod, Base UI, and Vite PWA.
- **Services:** SMTP email; local-disk attachments by default; hosted webhook and scheduled-job
  workers (see [known limits](#known-limits)).
- **Tests:** xUnit backend (80 tests) and Vitest frontend unit suite (124 tests), verified locally.

## Data and access

```text
Organization ── memberships, invitations, audit logs, webhooks
  └── Project ── Board ── Column ── WorkItem
                                      ├── comments, attachments, checklists
                                      ├── labels, watchers, history
                                      └── notifications and reminders
```

- A user may belong to multiple organizations. `OrganizationUser` is the authoritative membership;
  legacy organization/role fields and signed `orgIds` are not authorization sources.
- Account-only registration creates no membership. Workspace creation or invitation acceptance
  adds one. Invitations are bound to the authenticated email; registration-and-accept is atomic
  on relational databases.
- Organization sessions are checked against database membership, active state, role, Owner flag,
  and token version. Owners are Admins and cannot be demoted, removed, or leave without transferring
  ownership. Removal and archive invalidate stale sessions.
- Viewer is read-only except reminders on Active, unarchived work items. Members can create/move
  work and change status; Admins can manage projects/boards and edit/assign/archive work.
  Owner-only actions govern ownership and organization lifecycle.
- Every resource query is organization-scoped. Soft-deleted data is filtered from normal queries;
  restore is supported for applicable resources. Archived content is read-only and exposed only
  where authorized.
- Board columns start as Backlog, To Do, In Progress, Review, Done. Work-item status belongs to the
  item, not the column: moving an item into Done does not complete it.
- Timestamps are stored in UTC; user-facing calendar dates use IST (`Asia/Kolkata`). Work-item
  ordering uses gaps to avoid renumbering an entire column on each move.
- SQL Server/EF migrations are committed. Back up data and review SQL before production updates;
  `20261128130000_AddOrganizationManagement` requires each active organization to have an active
  Admin and assigns the oldest active Admin as Owner.

## API reference

Base URL: `http://localhost:5045/api` locally; `https://flowforge-app.runasp.net/api` in
production. Swagger in Development is the authoritative request/response schema. JSON enums are
strings. Protected routes use `Authorization: Bearer <token>`.

| Controller(s) | Main operations |
| --- | --- |
| `Auth` | Register, login, refresh; normal registration creates an account only. |
| `Organizations` | `/mine`, create, switch, profile, members/roles/removal, leave, ownership transfer, archive, restore, delete. |
| `Invitations` | Create/list/resend/revoke, anonymous validate, authenticated accept, SMTP diagnostics. |
| `Projects`, `Boards`, `Columns` | Workspace hierarchy, details, update, archive/restore, soft delete. |
| `WorkItems` | Create/list/edit/move/status/assign/archive/restore/soft delete. |
| `Comments`, `Attachments`, `Checklists`, `Labels` | Work-item collaboration and metadata. |
| `WorkItemWatchers`, `WorkItemHistories`, `Reminders`, `Notifications` | Watchers, activity, reminders, inbox and unread state. |
| `Dashboard`, `Reports`, `Search`, `Presence` | Role-specific snapshot, reports/XLSX, work search, online roster. |
| `AuditLogs`, `Webhooks`, `Users` | Administration and workspace operations. |
| `Chat` | Organization chat messages, paged history, unread state, read marker, delete-own-message. |

**Important routes**

| Method and route | Purpose/access |
| --- | --- |
| `GET /Organizations/mine` | Authenticated account's database-backed workspaces; public options route is removed. |
| `POST /Organizations` · `/Organizations/switch` | Authenticated workspace creation and switching. |
| `GET /Dashboard` | Any organization role; response sections are derived from the validated role and unauthorized sections are omitted. |
| `POST /Chat` | Send to the active organization room. |
| `GET /Chat/{roomId}/messages?roomType=organization&page=1&pageSize=50` | Page chat history. |
| `GET /Chat/{roomId}/unread?roomType=organization` | Get unread count/boundary. |
| `PUT /Chat/{roomId}/read?roomType=organization&lastReadMessageId={guid}` | Mark room read. |
| `DELETE /Chat/{messageId}` | Delete a message owned by the caller. |
| `GET /health` | API and SQL Server health check (outside `/api`). |

Responses include bare DTOs/lists, auth envelopes, paged results, or files depending on endpoint.
Errors include `success`, `message`, `traceId`, and optional validation `errors`. Common statuses:
400 invalid input, 401 unauthenticated, 403 forbidden, 404 missing/out-of-scope resource, 409
conflict, 429 rate limited, 500 unexpected error. `X-Correlation-ID` is accepted and echoed.

Limits: 600 requests/minute per authenticated user, 30/minute per anonymous IP, 5 login attempts
per minute per IP, and 5 workspace creations/hour per IP. Invitation creation is limited to 10 per
Admin per hour; resend has a five-minute cooldown and invitations expire after seven days.

### Invitations, audit, and webhooks

SMTP failure does not discard an invitation: delivery state and attempt details are stored, and
Admins can retry. Invitation acceptance requires authenticated normalized-email equality.
Audit-log endpoints provide filtered/paged records and statistics but audit coverage is not yet
universal. Webhooks support subscription CRUD and HMAC-signed test delivery; automatic event
publishing is not connected.

## Realtime

Both JWT-protected SignalR hubs accept bearer authentication; WebSocket clients pass the token as
`access_token`.

| Hub | Purpose |
| --- | --- |
| `/hubs/notifications` | Notifications, online presence, board roster and work-item/comment events, role and membership changes. Notification groups are `user:{id}`, `organization:{id}`, and `board:{id}`. Client fallback: WebSockets, SSE, then Long Polling. |
| `/hubs/chat` | Organization room membership, live messages, and typing events. Room group: `room:organization:{organizationId}`. Membership is checked before joining. |

Presence is in-memory and tracked per connection/user; app recycle clears it. Board events reach
the client, but end-to-end board query invalidation is not mounted. Chat currently has one General
room per organization, not project or direct-message rooms.

## Configuration

Use user secrets for development and environment variables for deployment. Environment variables
use double underscores for nested .NET settings.

| Setting | Purpose |
| --- | --- |
| `ConnectionStrings__DefaultConnection` | SQL Server connection string. |
| `Jwt__Key` | Random signing key of at least 32 characters; replace the committed placeholder. |
| `Jwt__Issuer`, `Jwt__Audience`, `Jwt__ExpiryInMinutes` | JWT validation and lifetime (default 480 minutes). |
| `Frontend__BaseUrl` | Invitation links; defaults to localhost in Development and production site otherwise. |
| `VITE_API_URL` | Frontend API base: `http://localhost:5045/api` locally, `/api` for same-origin production. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` (or `SMTP_KEY`) | SMTP connection. |
| `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME`, `SMTP_TIMEOUT_SECONDS`, `SMTP_ENABLE_SSL` | SMTP sender and delivery options. |

Development CORS allows `localhost:5173`, `5174`, and `5175`; production is same-origin.
Serilog writes to console and daily files under `FlowForge.API/Logs`. Attachments are stored under
`FlowForge.API/Storage/Attachments`.

## Build and test

Run from the repository root:

```powershell
dotnet build backend/src/FlowForge/FlowForge.slnx
dotnet test backend/src/FlowForge/FlowForge.Tests/FlowForge.Tests.csproj
npm --prefix frontend run build
npm --prefix frontend run lint
npm --prefix frontend run test:unit
```

The .NET solution and tests are under `backend/src/FlowForge`. For frontend Storybook, run
`npm --prefix frontend run storybook`. Add migrations after model changes:

```powershell
dotnet ef migrations add <Name> --project backend/src/FlowForge/FlowForge.Infrastructure --startup-project backend/src/FlowForge/FlowForge.API
dotnet ef database update --project backend/src/FlowForge/FlowForge.Infrastructure --startup-project backend/src/FlowForge/FlowForge.API
```

The optional `tools/seed/seed.mjs` script seeds demo records through the API. It creates demo
accounts and should only target a local database. `tools/seed/backdate.sql` is optional and uses
`sqlcmd`; generated seed state and SQL are git-ignored.

## Local AI drafting

The browser-only assistant drafts a title and two-sentence plain-text description using
Transformers.js in a Web Worker. AI is off by default; users enable individual features in
Settings. Verified model choices include Qwen2.5 0.5B (~380 MB quantized) and SmolLM2 360M
(~260 MB). Models download only when first used and are then reused; the 20-second deadline bounds
generation, not the initial download. Slow/unavailable models and invalid output fall back to
editable keyword-based drafts. No prompt is sent to a hosted AI service.

## Deployment

Production is a single same-origin MonsterASP.NET site: SPA/PWA at `/`, API at `/api`, SignalR at
`/hubs/*`, and health at `/health`.

1. Set `ASPNETCORE_ENVIRONMENT=Production`, a production SQL connection, strong JWT key, issuer
   `FlowForgeAPI`, audience `FlowForgeClient`, and SMTP settings.
2. Back up the database, review migrations/SQL, then apply migrations.
3. Build the client (`npm --prefix frontend run build`) with `VITE_API_URL=/api`; publish its
   generated assets in `FlowForge.API/wwwroot` with the API.
4. Verify `/`, a refreshed deep link, `/health`, account onboarding, workspace switching, owner
   lifecycle, invitation email links, PWA, and SignalR after deployment.

Do not use the development connection string or placeholder JWT key in production. Keep secrets
out of source control, avoid wildcard CORS for same-origin hosting, and use a least-privilege
database login. The Azure Blob implementation is not production-ready or registered by default.

## Known limits and next work

- No CI pipeline, Docker deployment, Redis, durable scheduler/queue, or multi-instance SignalR
  backplane. Hosted queues and presence are in-memory and are lost on process recycle.
- Scheduler checks every minute; reminder delivery is once-only, but overdue detection runs on
  every check. Export processing is not scheduled; CSV works while Excel/PDF generation is
  placeholder output.
- Domain-event contracts/dispatcher and webhook queue exist, but event handlers are not registered,
  so automatic audit/webhook publication is incomplete. Webhook mutation/test organization scoping
  needs hardening before broad exposure.
- Azure Blob storage credentials/presigned URLs need completion; local disk is the active provider.
- Board realtime invalidation and a full typing-indicator UI are incomplete.
- Other planned work: durable delivery/outbox, calendar and saved filters, complete exports,
  operational monitoring, backup/restore runbooks, and load/performance verification.

## Release status

Current documented version: **v0.11.0**. Account-first onboarding, organization lifecycle,
role-specific dashboards, organization chat, chat assistant context, PWA, local AI drafting, and
core work management are implemented. Production hardening is in progress; v1.0 targets operational
readiness, complete exports, and performance verification.

## Contributing

Keep controllers thin, put each operation in a feature/verb slice, validate with FluentValidation,
use database-backed membership for authorization, keep infrastructure behind Application
contracts, and reuse frontend tokens/shared components. Run backend and frontend builds, lint, and
tests before submitting; exercise migrations and affected account/invitation/realtime flows.

## License

MIT. See [LICENSE](LICENSE). Third-party packages and fonts retain their own licenses.
