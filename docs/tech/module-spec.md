# Module architecture & UI specifications

Technical specification for `src/modules/*` components, view conventions, and UI contracts in Bao Bì Vạn Phát v3.

## 1. Cloudflare runtime context

* **Runtime**: Single Cloudflare Worker serving React SPA + `/api/*` Hono routes (`cloudflare.config.ts`).
* **Database & Storage**: Cloudflare D1 (SQLite via Drizzle ORM). Cloudflare R2 (`baobivanphat-v3-media`) is bound as `MEDIA`; `Phiếu trả hàng` photos and delivery proof photos use it (proof photos expire after 90 days), plus permanent print design files (`design-file-*`).
* **Auth**: `better-auth` phone sign-in.
* **Stack**: versions, free-tier limits, vendor skills, and official docs live in [stack.md](stack.md).

## 2. Directory layout & discovery

Auto-discovery in `api/index.ts` and `app/main.tsx` dynamically mounts `routes.ts` and `entry.tsx`:

```
src/modules/<name>/
  routes.ts     HTTP boundary (input validation, explicit access: RouteAccess, & handlers; discovered by api/index.ts)
  entry.tsx     Browser route table (discovered automatically by app/main.tsx)
  schema.ts     Drizzle D1 table definitions owned by this module (single writer per table)
  model/        Pure algebraic domain types, state machines, math formulas (ZERO DB/HTTP I/O)
  service/      Database reads/writes, transactional consistency, and storage calls
  views/        React screens (List + Drawer using platform UI kit; no DB/service imports)
  public.ts     Explicit cross-module code contract (the ONLY TypeScript file other modules may import)
  public.css    Explicit cross-module stylesheet (the ONLY stylesheet other modules may import)
```

The current modules are those under `src/modules/`; `check-architecture.mjs` reads the actual imports and verifies they form an acyclic DAG, and that another module is reachable only through its `public.ts` or `public.css`. There is no separate boundary declaration to keep in sync. Note that optional files (`routes.ts`, `entry.tsx`, `schema.ts`, `views/`) are omitted when a module has no HTTP, UI, or stored tables.

## 2.1 Name fields

`name`, `full_name`, and `code` are owned by [glossary.md §26](../business/glossary.md#26-name-fields).

## 2.2 File organization (cohesion & Locality of Behavior)

No hard line-count ceiling applies to source files. Avoid artificial file fragmentation or thin wrapper files created only to satisfy a line cap:

- **Colocation & lifecycle cohesion**: Keep things that change together in the same file (for example a drawer form with its local state, or a workflow state transition with its guards). Split a file only when it mixes **2 or more distinct lifecycles or actors** (such as list/read queries + workshop pricing + conversion orchestration, or HTTP request parsing + SQL batch writes + pure validation).
- **Pure `model/` vs I/O `service/` vs thin `views/`**: Pure domain invariants, state transitions, and math live in `model/` with zero DB/HTTP I/O; persistence transactions live in `service/`; React `views/` keep JSX shallow and move non-trivial state machines, parsers, or formatters into pure helpers.
- **Rule of three for shared helpers**: Extract a shared helper (into module local helpers or `platform/`) once a pattern appears in ≥ 3 call sites or represents a single-source-of-truth domain rule (e.g. `Asia/Ho_Chi_Minh` date formatting, money rounding, `textOrNull`, audit field recording). Avoid premature abstraction for 1–2 uses.
- **One list table**: every list screen renders through `CatalogTable` from `src/modules/platform/public.ts`, which owns the scrolling wrapper with its `--row-pad` and the row shown when nothing matches. A screen supplies its header row, its rows, and a test id; it never copies the wrapper.
- **One declaration per wire shape**: a view type another module already publishes is imported from that module's `public.ts`, never restated.
- **No unreachable branch**: a branch the data model cannot produce is deleted, not kept as a fallback. A value that crosses a trust boundary keeps its validation.

## 2.3 Forbidden directions (enforced, not guidance)

`scripts/check-architecture.mjs` is the source of truth; `eslint.config.js` mirrors the same edges
(`#boundary-*` blocks) so editors flag them early. `tests/unit/check-boundaries.test.ts` plants a
forbidden edge and asserts non-zero, then asserts zero after removal.

* **Roots never import each other**: `app/` (browser) reaches `api/` (server) only over HTTP via
  `apiFetch`; `api/` never imports `app/`; neither imports `scripts/`, and `scripts/` imports neither
  root. Rationale: a TS import across these groups would drag server code into the browser bundle,
  React/DOM code into the Worker, or node tooling into a deployable.
* **Modules never import the roots**: discovery flows root -> module through `import.meta.glob`
  (`app/main.tsx` for `entry.tsx`, `api/index.ts` for `routes.ts`); the reverse inverts it. Roots reach
  modules only through `public.ts`/`public.css`.
* **Server code never depends on client UI values**: `service/`, `routes.ts`, and `schema.ts` must not
  value-import `views/**/*.tsx` or `entry.tsx`. Sharing a wire shape is allowed only as
  `import type` from a `views/*.ts` file (for example the production board types).
* **Tests are exempt**: `*.test.ts(x)` files may wire the app or import UI helpers to assert behavior
  (for example `platform/input-validation.test.ts` driving `createApp` over HTTP).

## 3. UI list + drawer contract

A screen composes the shared components; it never restates their markup or rules. `Drawer` in
`src/modules/platform/views/Drawer.tsx` owns drawer chrome, footer actions, and the print icon;
`CatalogTable` owns every list wrapper, row rhythm, and column alignment; `SmartDate` owns every
rendered date, on screen and on print. Layout, design tokens, and the desktop breakpoint at
`>= 1024px` live in `src/modules/platform/public.css` and the components that read them. A rule a
component cannot enforce is a review rule: a screen that copies a wrapper or formats a date by hand
is a review defect. The module architecture check refuses an import that crosses a module boundary.

* **Testability**: Place stable `data-testid` attributes on interactive elements for Playwright specs and `scripts/control-v3.mjs`.
