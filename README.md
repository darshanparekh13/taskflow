# TaskFlow

TaskFlow is a project management web app, similar to Asana, Jira or Basecamp. It covers projects,
Kanban boards, tasks, team chat, status updates, time tracking, files and reports.

This repo holds the **frontend only**. It ships with a full **in-browser mock backend**, so you can
run and use the whole app with no server. When a real backend exists, you switch one environment
variable and the app talks to it over HTTP. The contract between the two is
[`API_SPEC.md`](API_SPEC.md).

---

## Features

| Area | What you can do |
| --- | --- |
| **Auth** | Log in, register, forgot and reset password, refresh the session automatically |
| **Projects** | Create, edit, duplicate, archive and favourite projects; track progress and health |
| **Members & roles** | Add project members as Owner, Manager, Contributor or Viewer |
| **Board** | Kanban board with drag and drop, custom stages (columns), WIP limits and labels |
| **Tasks** | List, board and timeline views; subtasks, dependencies, assignees, priorities, due dates, bulk actions, **My Tasks** |
| **Comments** | Threaded comments, Markdown, `@mentions` and reactions |
| **Status updates** | Post project updates (On track / At risk / Off track), which set the project's health |
| **Messaging** | Project channels and direct messages, threads, typing indicators, realtime delivery |
| **Notifications** | Bell with unread count, notification page, per-user notification settings |
| **Activity** | Audit timeline for each project and each task |
| **Time tracking** | One running timer per user, manual entries, weekly timesheet |
| **Files** | Upload by drag and drop (25 MB limit, checked file types), preview, download |
| **Search** | Global search with a command palette |
| **Dashboard & reports** | Charts for workload, time and project status; CSV export |
| **Admin** | Manage users, roles and permissions, plus mock-backend system settings |

Every screen has a loading skeleton, an empty state, an error state with **Retry**, and toast
messages. The app supports light and dark themes, works on small screens, and can be used with the
keyboard.

---

## Quick start

Requirements: **Node.js 18.18 or newer** and npm.

```bash
npm install
cp .env.example .env      # defaults to mock mode
npm run dev               # http://localhost:5173
```

### Demo accounts

The login page has one-click buttons for each role. You can also type the details. The password for
every account is **`Password123!`**.

| Role | Email | What it can do |
| --- | --- | --- |
| Admin | `admin@taskflow.test` | Everything: all projects, users, roles and system settings |
| Manager | `manager@taskflow.test` | Create projects, see reports, read roles |
| Member | `member@taskflow.test` | Create projects and work on the projects they belong to |
| Guest | `guest@taskflow.test` | Read only; cannot send messages |

Demo data is seeded with a fixed random seed, so everyone sees the same data. Your changes are saved
in your browser's `localStorage`. To start over, go to **Admin → System → Reset demo data**.

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server on port 5173 |
| `npm run build` | Type-check, then build for production into `dist/` |
| `npm run preview` | Serve the production build |
| `npm run lint` | Run ESLint (fails on any warning) |
| `npm run typecheck` | Run the TypeScript compiler with no output |
| `npm test` | Run unit and component tests once (Vitest) |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:e2e` | Build, serve on port 4173 and run the Playwright end-to-end tests |
| `npm run format` | Format the code with Prettier |

> Vite 5 and Vitest 2 are pinned on purpose so the project runs on Node 18. Do not upgrade to Vite 6
> or later unless you also upgrade Node.

The first time you run the E2E tests, install the browser with `npx playwright install chromium`.

---

## Environment variables

| Variable | Values | Default | Purpose |
| --- | --- | --- | --- |
| `VITE_API_MODE` | `mock` \| `real` | `mock` | `mock` uses the in-browser backend; `real` sends HTTP requests |
| `VITE_API_BASE_URL` | URL | `/api/v1` | Base URL of the real API (used only when the mode is `real`) |

See [`.env.example`](.env.example).

---

## Tech stack

React 18, TypeScript (strict), Vite 5, React Router 6, TanStack Query 5, Zustand, React Hook Form
with Zod, Tailwind CSS with Radix UI (shadcn/ui style), dnd-kit, Recharts, TanStack Virtual and
Sonner. Tests use Vitest, Testing Library and Playwright.

---

## Architecture

```mermaid
flowchart LR
  UI["Page / component"] --> Hooks["features/&lt;x&gt;/hooks.ts<br/>(TanStack Query)"]
  Hooks --> Api["features/&lt;x&gt;/api.ts"]
  Api --> Client["lib/apiClient.ts<br/>envelope, errors, token refresh"]
  Client -->|VITE_API_MODE=mock| Mock["src/mocks/server.ts<br/>router + handlers + localStorage DB"]
  Client -->|VITE_API_MODE=real| HTTP["fetch → VITE_API_BASE_URL"]
  RT["lib/realtime.ts"] -->|mock| MockSocket["src/mocks/socket.ts"]
  RT -->|real| WS["WebSocket ${base}/ws"]
  Stores["Zustand stores<br/>session · ui · timer"] -.-> UI
```

- **Components never call the API directly.** They use a feature's hooks. The hooks call the
  feature's `api.ts`, which calls `lib/apiClient`.
- **`lib/apiClient.ts`** is the only file that knows the `{ data, meta }` / `{ error }` envelope.
  It throws `ApiError` with the error codes from the spec. On a `401` it refreshes the token once
  (shared by all waiting requests) and logs the user out if the refresh fails.
- **Server state** lives only in TanStack Query. **Client state** (session, UI, running timer)
  lives in Zustand stores in `src/stores/`.
- **Permissions:** the UI checks every action with `can()` from `lib/permissions.ts`. The mock
  backend enforces the same rules.
- **Pages load lazily:** each page module exports `Component`, and React Router loads it on demand.

### Folder layout

```text
src/
  app/            router, providers, layouts, route guards, realtime bridge
  components/     shared components (+ components/ui = Radix/shadcn primitives)
  features/<x>/   api.ts · hooks.ts · types.ts · schemas.ts · components/ · pages/
  lib/            apiClient, transport, permissions, realtime, formatters, URL state
  mocks/          mock server: router, db, seed/, handlers/, socket, config
  stores/         Zustand stores
  types/api.ts    every type and enum from API_SPEC.md
e2e/              Playwright tests
docs/             API_SPEC_CHANGES.md: spec gaps and the assumptions made for them
```

---

## How mock mode works

When `VITE_API_MODE=mock`, `apiClient` loads `src/mocks/server.ts` with a dynamic import, so the mock
code is left out of a `real` build.

- **Router:** handlers are registered as `router.add('METHOD /path/:param', handler)` and receive
  the same request shape a real server would.
- **Database:** an in-memory database seeded from `src/mocks/seed/` and saved to `localStorage`
  (key `taskflow.mock.db`).
- **Rules:** handlers validate input with Zod, check permissions, enforce the business rules in
  `API_SPEC.md` §6, write activity-log rows and return the real response envelopes and error codes.
- **Realtime:** `src/mocks/socket.ts` sends events the way a WebSocket would. It can also simulate
  other users who chat, send notifications and move tasks.
- **Dev controls** (**Admin → System**): network latency, a random failure rate (to test error
  states), the realtime simulation, and reset demo data. They are saved in `localStorage` under
  `taskflow.mock.config`.

---

## Switching to the real backend

1. Build a backend that matches [`API_SPEC.md`](API_SPEC.md). Read
   [`docs/API_SPEC_CHANGES.md`](docs/API_SPEC_CHANGES.md) first: it lists every place the spec was
   silent and the behaviour the frontend expects there.
2. Set the environment variables:

   ```env
   VITE_API_MODE=real
   VITE_API_BASE_URL=https://your-api.example.com/api/v1
   ```

3. Make sure the backend:
   - returns `{ data, meta }` on success and `{ error: { code, message, details } }` on failure;
   - accepts `Authorization: Bearer <accessToken>` and supports token refresh;
   - serves realtime events over a WebSocket at `${VITE_API_BASE_URL}/ws?token=<accessToken>`;
   - allows CORS from the frontend's origin.
4. Run `npm run build` and deploy `dist/` as a static site. Set up a SPA fallback so every route
   serves `index.html`.

No other code changes are needed.

---

## Adding a new endpoint

1. **Spec:** add the endpoint to `API_SPEC.md`. If it fills a gap, also note it in
   `docs/API_SPEC_CHANGES.md`.
2. **Types:** add the request and response types to `src/types/api.ts`. Write enums as `as const`
   arrays so Zod can use them with `z.enum(X)`.
3. **Mock handler:** add the route in `src/mocks/handlers/<section>.ts`:

   ```ts
   router.add('POST /projects/:projectId/widgets', (ctx) => {
     const user = requireUser(ctx);
     const body = parseBody(ctx, widgetSchema);
     // check access, then change getDb() ...
     return created(toWidget(record)); // or ok(...) / success(); throw with fail(code, msg)
   });
   ```

   If it is a new file, register it in `src/mocks/handlers/index.ts`.
4. **API function:** add the call to `src/features/<x>/api.ts`:

   ```ts
   create: (projectId: string, body: CreateWidgetBody) =>
     api.post<Widget>(`/projects/${projectId}/widgets`, body),
   ```

5. **Hook:** wrap it in `src/features/<x>/hooks.ts` with `useQuery` or `useMutation`. For mutation
   toasts, pass `meta: { success: 'Widget created' }`, or `meta: { silent: true }` to show none.
6. **Tests:** add a handler test next to the handler (`*.test.ts`, which uses
   `src/mocks/test-utils.ts`). Add an E2E test in `e2e/` if a user flow changes.

---

## Testing

- **Unit and component tests** (`npm test`) cover the mock router, the business rules in the
  handlers, permissions, the API client, file rules, and forms.
- **End-to-end tests** (`npm run test:e2e`) cover login, projects, tasks and the board, status
  updates, messaging, time tracking and files, reports, and admin users. They run against the
  production build with the realtime simulation turned off, so the results are repeatable.

---

## Project docs

- [`API_SPEC.md`](API_SPEC.md): the API contract (endpoints, types, permission matrix, business rules)
- [`docs/API_SPEC_CHANGES.md`](docs/API_SPEC_CHANGES.md): spec gaps and the frontend's assumptions
- [`CLAUDE.md`](CLAUDE.md): coding rules for this repo
