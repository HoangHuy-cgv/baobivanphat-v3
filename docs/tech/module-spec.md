# Module architecture & UI specifications

Technical specification for `src/modules/*` components, view conventions, and UI contracts in Bao Bì Vạn Phát v3.

## 1. Cloudflare runtime context

* **Runtime**: Single Cloudflare Worker serving React SPA + `/api/*` Hono routes (`cloudflare.config.ts`).
* **Database & Storage**: Cloudflare D1 (SQLite via Drizzle ORM) + Cloudflare R2 (`baobivanphat-v3-media`).
* **Auth**: `better-auth` phone sign-in.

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
  public.ts     Explicit cross-module contract (the ONLY file other modules may import)
```

Current shipped modules (acyclic DAG verified by `check-architecture.mjs`): `platform` (shared helpers, no `entry.tsx`), `access`, `cash` (shared cash/transfer/close persistence, no `routes.ts`/`entry.tsx`/`views/`), `catalog`, `money` (`/money` UI & workflows, no `schema.ts`), `sales` (`Xin giá` & `Đơn hàng`). Note that optional files (`routes.ts`, `entry.tsx`, `schema.ts`, `views/`) are omitted when a module has no HTTP, UI, or persistence surface.

## 2.1 Name fields

`name` is the short name on every UI surface. `full_name` is the legal name used on printed documents, contracts, and e-invoices, falling back to `name` when empty. `code` is the machine identifier used for backend links and is hidden on UI except the document codes the money drawer and `Phải thu` subtable allow. No table keeps a second short-name column. The employee table drops `short_name`; its old `name` becomes `full_name`, its old `short_name` becomes `name`, and the seed and sidebar read `name`.

## 2.2 File organization (cohesion & Locality of Behavior)

No hard line-count ceiling applies to source files. Avoid artificial file fragmentation or thin wrapper files created only to satisfy a line cap:

- **Colocation & lifecycle cohesion**: Keep things that change together in the same file (for example a drawer form with its local state, or a workflow state transition with its guards). Split a file only when it mixes **2 or more distinct lifecycles or actors** (such as list/read queries + workshop pricing + conversion orchestration, or HTTP request parsing + SQL batch writes + pure validation).
- **Pure `model/` vs I/O `service/` vs thin `views/`**: Pure domain invariants, state transitions, and math live in `model/` with zero DB/HTTP I/O; persistence transactions live in `service/`; React `views/` keep JSX shallow and move non-trivial state machines, parsers, or formatters into pure helpers.
- **Rule of three for shared helpers**: Extract a shared helper (into module local helpers or `platform/`) once a pattern appears in ≥ 3 call sites or represents a single-source-of-truth domain rule (e.g. `Asia/Ho_Chi_Minh` date formatting, money rounding, `textOrNull`, audit field recording). Avoid premature abstraction for 1–2 uses.

## 3. UI list + drawer contract

All layout rules, responsive breakpoints (`>= 1024px` desktop and `390px` standalone floor phone views), design tokens, shared UI kit primitives, and screen-by-screen list/drawer specifications are owned by [docs/designs/ui-list-drawer-contract.md](../designs/ui-list-drawer-contract.md).

Implementation delivery stages, the six mandatory UI states, and the three Definition of Done gates are owned by [docs/designs/frontend-feature-map.md](../designs/frontend-feature-map.md).

* **Testability**: Place stable `data-testid` attributes on interactive elements for Playwright specs and `scripts/control-v3.mjs`.
