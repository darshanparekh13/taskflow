# Master Prompt for Claude Code – TaskFlow Frontend

## How to use

1. Create an empty folder, e.g. `taskflow/`, and `cd` into it.
2. Copy `API_SPEC.md` into it (Claude Code must read it as the contract).
3. Run `claude`, press **Shift+Tab** until you see **plan mode**.
4. Paste everything inside the block below.
5. Review the plan it gives you, approve it, and let it build phase by phase.
6. After the build, use the "Follow-up prompts" at the bottom.

---

## PROMPT (copy from here)

````text
You are a senior frontend architect and engineer. Build a complete, production-quality
PROJECT MANAGEMENT SYSTEM called "TaskFlow" in this empty folder. You have full freedom over
structure and tooling choices not specified below.

The file ./API_SPEC.md is the single source of truth for the backend contract. Read it fully
first. Every type, enum, endpoint, envelope, pagination rule and business rule in it must be
mirrored by the frontend. Do not invent endpoints or fields; if something is missing, add it
to a file docs/API_SPEC_CHANGES.md and tell me.

START IN PLAN MODE. Before writing code, produce a plan covering: folder structure, data flow,
routes, component list, mock-data strategy, phase breakdown with acceptance criteria per phase,
and any assumptions. Wait for my approval before implementing.

=====================================================================
1. GOAL
=====================================================================
A fully working frontend that runs ONLY on test data (no real backend), with a mock API layer
that exactly mimics API_SPEC.md so I can later build the real backend independently and switch
over by changing one environment variable.

=====================================================================
2. TECH STACK (fixed)
=====================================================================
- React 18 + TypeScript (strict) + Vite
- Tailwind CSS + shadcn/ui (Radix) + lucide-react icons
- React Router v6 (data router, lazy routes)
- TanStack Query v5 for all server state (queries, mutations, optimistic updates, invalidation)
- Zustand for small client state (auth session, UI prefs, running timer, theme)
- React Hook Form + Zod for every form and validation
- @dnd-kit for drag & drop (board columns and cards, stage reorder)
- Recharts for charts
- date-fns for dates
- Tiptap (or react-markdown + textarea) for rich text / markdown editors
- Vitest + React Testing Library for unit/component tests; Playwright for 3-5 critical E2E flows
- ESLint + Prettier + TypeScript strict; path alias "@/"
- Package manager: npm

=====================================================================
3. ARCHITECTURE RULES
=====================================================================
Feature-based structure:

src/
  app/            (router, providers, layouts, guards)
  components/ui/  (shadcn primitives)
  components/     (shared: DataTable, EmptyState, ConfirmDialog, UserAvatar, PriorityBadge,
                   StatusBadge, RichTextEditor, FileDropzone, PageHeader, Skeletons, ErrorState)
  features/
    auth/ users/ roles/ projects/ members/ stages/ tasks/ board/ comments/
    status-updates/ messaging/ notifications/ activity/ time-tracking/ files/
    reports/ dashboard/ search/ settings/
    (each feature: api.ts, hooks.ts, types.ts, schemas.ts, components/, pages/)
  lib/            (apiClient, queryClient, utils, permissions, formatters)
  mocks/          (see section 4)
  types/          (api.ts = ALL interfaces and enums copied exactly from API_SPEC.md)

Rules:
- Components never call the mock directly. Flow is: component -> feature hook (TanStack Query)
  -> feature api.ts -> lib/apiClient -> (mock adapter OR real HTTP).
- The API client reads VITE_API_MODE=mock|real and VITE_API_BASE_URL. In "mock" mode the client
  routes calls into the mock server; in "real" mode it uses fetch/axios against the base URL.
  Switching must need zero component changes.
- Handle the response envelope ({data, meta} / {error}) in ONE place (apiClient). Throw a typed
  ApiError. Use the exact error codes from the spec.
- Implement token handling per spec (access + refresh, auto refresh on 401, logout on failure).
- Every list screen supports server-style pagination, sorting, search and filters via query params
  that sync to the URL.
- Every screen has loading skeletons, empty states, error states with retry, and success/failure
  toasts.
- Accessible (keyboard navigable, aria labels, focus rings), responsive (mobile, tablet,
  desktop), light + dark theme.
- No `any`, no unused code, no giant files (>300 lines) – split components.

=====================================================================
4. MOCK API LAYER (critical)
=====================================================================
Build src/mocks/ as an in-memory mock backend that implements EVERY endpoint in API_SPEC.md
(sections 4.1 – 4.17) with identical paths, methods, request bodies, response shapes,
envelopes, pagination meta, filters, sorting, and error codes.

- Use a small router (path pattern matching with :params) that maps "METHOD /path" to handlers.
- In-memory database seeded at startup, persisted to localStorage so data survives refresh;
  provide a "Reset demo data" button in Settings.
- Simulate latency (200–600 ms random, configurable) and occasional failures only when a
  debug toggle is on.
- Enforce business rules from section 6 of the spec (default stages, task keys, completedAt on
  DONE, WIP advisory, progress calculation, one running timer, notifications on mention/assign,
  activity log entries on every mutation, status update changing project health, etc.).
- Enforce permissions (system roles + project roles) in the mock handlers and return FORBIDDEN
  exactly like the real backend would. The UI must also hide/disable actions via a shared
  `can(permission, context)` helper in lib/permissions.
- Simulate realtime: an event emitter that fires message.created, typing, notification.created,
  task.updated at random intervals from "other users", so chat and notifications feel live.
  Expose it through a `useRealtime()` hook with the same shape a WebSocket version would have.
- File upload: store files as object URLs/base64 in the mock; enforce 25 MB and allowed types.
- Seed data (realistic, not lorem ipsum):
  - 12 users across all 4 system roles (with avatars via initials/colors), 1 login per role:
    admin@taskflow.test, manager@taskflow.test, member@taskflow.test, guest@taskflow.test
    (password "Password123!"). Show these as quick-login buttons on the login page in mock mode.
  - 6 projects in different statuses/health (e.g. Website Redesign, Mobile App v2, Q4 Marketing
    Campaign, Data Migration, Customer Portal, Internal Tools), each with 4–6 stages,
    8–25 tasks (mixed types/priorities/due dates incl. overdue), subtasks, labels, comments,
    dependencies, time entries, files, 3–6 status updates with reactions/comments.
  - 10+ channels (project channels, group chats, direct messages) with 20–60 messages each,
    reactions, replies, attachments.
  - 40+ notifications, 150+ activity log entries, 3 months of time entries for reports.
- Seed generation must be deterministic (seeded RNG) so tests are stable.

=====================================================================
5. SCREENS & FEATURES (all must be fully working with CRUD)
=====================================================================
Auth: login, register, forgot/reset password, session handling, profile + change password,
      route guards, role-based menu.

App shell: collapsible sidebar (Dashboard, My Tasks, Projects (+ favorites), Messages,
      Notifications, Time, Reports, Files, Team, Settings, Admin), top bar with global search
      (Cmd/Ctrl+K command palette hitting /search), notification bell with unread badge and
      dropdown, running-timer indicator, theme toggle, user menu.

Dashboard: KPI cards, my open/overdue/due-this-week, tasks-by-stage chart, upcoming deadlines,
      recent activity, hours this week (from GET /dashboard).

Projects: list with grid/table toggle, search, filters (status, health, owner, favorites),
      sort, pagination; create/edit project dialog (all fields, templates optional, member
      picker); favorite, archive, duplicate, delete (with confirm). Project detail layout with
      tabs: Overview, Board, List, Timeline/Gantt-lite, Status Updates, Chat, Files, Time,
      Activity, Members, Settings (stages, labels, danger zone).

Stages: create, rename, recolor, set category and WIP limit, drag to reorder, delete with
      "move tasks to" flow.

Board (Kanban): columns = stages, cards = tasks; drag cards between/within columns (calls
      PATCH /tasks/:id/move with optimistic update and rollback on error); quick-add card per
      column; WIP warning; filters (assignee, label, priority, due); swimlane toggle by assignee;
      card shows key, title, priority, labels, assignees, due date, subtask progress, counts.

Tasks: List view (sortable table, inline edit, bulk actions via /tasks/bulk), task detail
      drawer/page: title, markdown description, type, priority, stage, assignees, labels, dates,
      estimate, story points, dependencies, subtasks checklist (add/toggle/reorder/delete),
      comments with @mentions and replies, attachments, time entries + start/stop timer, activity
      tab; duplicate, delete; My Tasks page grouped by due date.

Status Updates: per-project feed; create/edit with health (On track / At risk / Off track),
      progress, summary, accomplishments, blockers, next steps; emoji reactions; comments;
      health badge updates project header.

Messaging: Slack-like layout – channel list (Projects / Groups / Direct) with unread badges,
      message pane with infinite scroll upward (cursor), composer with markdown, @mentions,
      emoji reactions, reply-to, edit/delete own, file attachments, typing indicator, mark as
      read, mute, create group/DM dialog, add/remove members.

Notifications: dropdown + full page, filter by type/read, mark one/all read, delete,
      preferences matrix (in-app/email per type), clicking navigates to the entity.

Activity: project and task activity timelines with filters and "changes" diff rendering.

Time tracking: global timer widget (start/stop persisted across refresh), timesheet page
      (week view, add/edit/delete manual entries, billable toggle), per-task and per-project
      time tabs.

Files: per-project file manager (grid/list, search, type filter, drag-drop upload with progress,
      preview for images/PDF, rename, new version, download, delete), files on tasks and chat.

Reports: project summary, burndown, velocity, workload, time reports with date range, group-by,
      charts + tables, CSV export (generate client-side in mock mode).

Team/Admin: users table (create, edit role, deactivate, delete), roles & permissions editor
      (permission checklist), system settings, demo-data reset and mock-latency toggle.

=====================================================================
6. QUALITY BAR
=====================================================================
- Zero TypeScript errors, zero ESLint errors, `npm run build` passes.
- Tests: unit tests for mock router, permissions helper, business-rule handlers, utils;
  component tests for forms (Zod validation), board drag logic, chat composer;
  Playwright E2E: (1) login + create project + create stage + create task,
  (2) drag task across stages and see completedAt set, (3) post status update,
  (4) send chat message and see it, (5) start/stop timer and see it in a report.
- Add scripts: dev, build, preview, lint, typecheck, test, test:e2e.
- Performance: route-level code splitting, virtualized long lists (messages, tables > 100 rows),
  memoized board cards.
- README.md: setup, scripts, architecture diagram (mermaid), env variables, how mock mode works,
  how to switch to the real backend, how to add a new endpoint.
- Also generate docs/POSTMAN_COLLECTION.json (or OpenAPI 3.1 at docs/openapi.yaml) derived from
  API_SPEC.md so backend developers can import it.

=====================================================================
7. DESIGN
=====================================================================
Clean, modern, professional SaaS look (think Linear/Asana/ClickUp quality): neutral palette
with one primary accent, consistent 4px spacing scale, subtle shadows, rounded-lg, tasteful
micro-interactions, Inter font. Define design tokens in tailwind config/CSS variables and
reuse them. Health colors: green/amber/red. Priority colors consistent everywhere.

=====================================================================
8. PHASES (implement in this order, commit after each, stop and summarise after each)
=====================================================================
Phase 0  Scaffold, tooling, types from spec, apiClient, mock router skeleton, providers.
Phase 1  Mock DB + seed + auth + users/roles + app shell + route guards.
Phase 2  Projects, members, stages, labels (CRUD + UI + permissions).
Phase 3  Tasks, subtasks, comments, board (drag & drop), list view, task detail.
Phase 4  Status updates, activity log, notifications, global search.
Phase 5  Messaging with simulated realtime.
Phase 6  Time tracking, files.
Phase 7  Dashboard, reports, admin/settings, polish (dark mode, a11y, responsiveness).
Phase 8  Tests (unit + E2E), README, OpenAPI/Postman export, final audit against API_SPEC.md.

After each phase: run typecheck, lint, tests and the dev server; fix everything; then give me
a short summary (what works, what is mocked, how to try it) before moving on.

=====================================================================
9. FINAL AUDIT (do this at the end)
=====================================================================
Produce docs/COVERAGE.md: a table listing every endpoint in API_SPEC.md with columns
[endpoint | mock handler implemented | UI screen that uses it | test coverage]. No row may be
empty. Then list any deviations or assumptions.

Begin now in plan mode: ask me any clarifying questions first (max 5), then present the plan.
````

---

## Follow-up prompts (use after the build)

**Verify everything works**
```text
Run the app and walk through every screen as each of the 4 demo users. List every bug, dead
button, missing empty state or permission leak, then fix them all.
```

**Backend swap test**
```text
Run a small Express stub (in /tmp, not in the repo) that returns 404 for everything. Set
VITE_API_MODE=real and confirm the app shows proper error states and nothing crashes.
```

**Realism pass**
```text
Audit the seed data for realism and variety. Make dashboards and reports look like a real
company's last 3 months, including overdue items, at-risk projects and busy chat channels.
```

**Polish**
```text
Review the UI like a design lead: spacing, typography, contrast in dark mode, mobile layouts,
loading states, animations. Fix the 20 most impactful issues.
```

## Tips

- Put the prompt's rules in a `CLAUDE.md` after Phase 0 (ask: "Create CLAUDE.md summarising the
  architecture rules and commands") so every new session keeps the same conventions.
- If context gets long between phases, run `/compact` or start a new session and say:
  "Read CLAUDE.md, API_SPEC.md and docs/COVERAGE.md, then continue with Phase N."
- Use `git init` first so you can roll back any phase.
