# Module architecture & UI specifications

Technical specification for `src/modules/*` components, view conventions, and UI contracts in Bao Bì Vạn Phát v3.

## 1. Cloudflare runtime context

* **Runtime**: Single Cloudflare Worker serving React SPA + `/api/*` Hono routes (`cloudflare.config.ts`).
* **Database & Storage**: Cloudflare D1 (SQLite via Drizzle ORM). Cloudflare R2 (`baobivanphat-v3-media`) is bound as `MEDIA`; `Phiếu trả hàng` photos use it ([purchase-api.md](purchase-api.md)), and [FEATURES.md](../FEATURES.md) Z2 owns the status of the other uploads.
* **Auth**: `better-auth` phone sign-in.
* **Stack**: versions, free-tier limits, vendor skills, and official docs live in [stack.md](stack.md).

## 2. Directory layout & discovery

Auto-discovery in `api/index.ts` and `app/main.tsx` dynamically mounts `routes.ts` and `entry.tsx`:

```
src/modules/<name>/
  manifest.ts   Module boundary declaration (dependencies & owned SQL tables for check-architecture.mjs)
  routes.ts     HTTP boundary (input validation, explicit access: RouteAccess, & handlers; discovered by api/index.ts)
  entry.tsx     Browser route table (discovered automatically by app/main.tsx)
  schema.ts     Drizzle D1 table definitions owned by this module (single writer per table)
  model/        Pure algebraic domain types, state machines, math formulas (ZERO DB/HTTP I/O)
  service/      Database reads/writes, transactional consistency, and storage calls
  views/        React screens (List + RecordDrawer using platform UI kit; no DB/service imports)
  public.ts     Explicit cross-module code contract (the ONLY TypeScript file other modules may import)
  public.css    Explicit cross-module stylesheet surface (the ONLY stylesheet other modules may import)
```

The current modules are those under `src/modules/`; each `manifest.ts` declares its dependencies and owned SQL tables, and `check-architecture.mjs` verifies the acyclic DAG. Note that optional files (`routes.ts`, `entry.tsx`, `schema.ts`, `views/`) are omitted when a module has no HTTP, UI, or persistence surface.

## 2.1 Name fields

`name`, `full_name`, and `code` are owned by [glossary.md §26](../business/glossary.md#26-name-fields).

## 2.2 File organization (cohesion & Locality of Behavior)

No hard line-count ceiling applies to source files. Avoid artificial file fragmentation or thin wrapper files created only to satisfy a line cap:

- **Colocation & lifecycle cohesion**: Keep things that change together in the same file (for example a drawer form with its local state, or a workflow state transition with its guards). Split a file only when it mixes **2 or more distinct lifecycles or actors** (such as list/read queries + workshop pricing + conversion orchestration, or HTTP request parsing + SQL batch writes + pure validation).
- **Pure `model/` vs I/O `service/` vs thin `views/`**: Pure domain invariants, state transitions, and math live in `model/` with zero DB/HTTP I/O; persistence transactions live in `service/`; React `views/` keep JSX shallow and move non-trivial state machines, parsers, or formatters into pure helpers.
- **Rule of three for shared helpers**: Extract a shared helper (into module local helpers or `platform/`) once a pattern appears in ≥ 3 call sites or represents a single-source-of-truth domain rule (e.g. `Asia/Ho_Chi_Minh` date formatting, money rounding, `textOrNull`, audit field recording). Avoid premature abstraction for 1–2 uses.
- **One list table**: every list screen renders through `CatalogTable` from `src/modules/platform/public.ts`, which owns the scrolling wrapper with its `--row-pad`, the `STT` ordinal column, and the row shown when nothing matches. A screen supplies its header row, its rows, and a test id; it never copies the wrapper.
- **One declaration per wire shape**: a view type another module already publishes is imported from that module's `public.ts`, never restated.
- **No unreachable branch**: a branch the data model cannot produce is deleted, not kept as a fallback. A value that crosses a trust boundary keeps its validation.

## 3. UI list + drawer contract

All layout rules, responsive breakpoints (`>= 1024px` desktop and `390px` standalone floor phone views), design tokens, shared UI kit primitives, and mandatory UI laws are owned by [docs/designs/ui-contract.md](../designs/ui-contract.md).

The six mandatory UI states and the Definition of Done for a screen are owned by
[docs/designs/ui-contract.md](../designs/ui-contract.md) §5 and §6.

* **Testability**: Place stable `data-testid` attributes on interactive elements for Playwright specs and `scripts/control-v3.mjs`.
