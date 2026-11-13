# TaskFlow – working rules

Frontend-only project management app. **`API_SPEC.md` is the contract**; gaps go in
`docs/API_SPEC_CHANGES.md`. The full brief is `CLAUDE_CODE_MASTER_PROMPT.md` (phases 0–8; stop and
summarise after each phase, commit per phase on branch `claude-code`).

## Commands

`npm run dev` · `build` · `preview` · `lint` · `typecheck` · `test` · `test:e2e` · `format`
Node 18.18 is installed → Vite 5 / Vitest 2 are pinned on purpose; do not bump to Vite 6+.
`test:e2e` builds and serves the production bundle on :4173 (deterministic; dev server stays on :5173).

## Architecture

- Flow: component → `features/<x>/hooks.ts` (TanStack Query) → `features/<x>/api.ts` → `lib/apiClient`
  → mock (`src/mocks/server.ts`) or real HTTP. Components never import `src/mocks`.
- `VITE_API_MODE=mock|real`, `VITE_API_BASE_URL`. Mock is dynamically imported (stays out of real builds).
- `lib/apiClient.ts` is the only place that knows the `{data,meta}/{error}` envelope; throws `ApiError`
  with spec error codes; one shared refresh on 401; logout when refresh fails.
- Mutation toasts are global: pass `meta: { success: '...' }` (or `silent: true`) to `useMutation`.
- `src/types/api.ts` = every spec type/enum (enums are `as const` arrays → `z.enum(X)`).
- Mock: `router.add('METHOD /path/:p', handler)` in `src/mocks/handlers/<section>.ts`, registered in
  `handlers/index.ts`. Handlers return `ok/created/success(...)` and throw via `fail(code, msg)`.
- Client state: Zustand stores in `src/stores/` (session, ui, timer). Server state only in TanStack Query.
- Features: `src/features/<name>/{api,hooks,types,schemas}.ts + components/ + pages/`.
- Pages are route-lazy: export `Component` from the page module.

## Rules

- TS strict, no `any` (only exception: `ActivityChange` in types/api.ts), no unused code, files ≤ 300 lines.
- Every screen: skeleton, empty state, error state with retry, toasts. Lists sync filters to the URL.
- UI permission checks go through `can()` in `lib/permissions.ts`; the mock enforces the same rules.
- Accessible (labels, focus rings, keyboard), responsive, light + dark via CSS tokens in `src/index.css`.
- Seed data must stay deterministic (seeded RNG).
- Dialog forms: put `useForm` in a child rendered inside `DialogContent` (mounted fresh per open)
  with computed `defaultValues`; never `reset()` in an effect (races with typing). Also never put
  `form` in effect deps (it is a new object on every formState change);
  destructure `const { reset } = form` and depend on `reset`.
- Admin UI (`/admin`) is gated on `user.update` / `role.manage`; MANAGER keeps API-level `role.read` only.
