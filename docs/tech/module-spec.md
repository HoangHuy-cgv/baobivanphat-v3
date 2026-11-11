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
  routes.ts     HTTP boundary (input validation & route handlers; discovered by api/index.ts)
  entry.tsx     Browser route table (discovered automatically by app/main.tsx)
  schema.ts     Drizzle D1 table definitions owned by this module (single writer per table)
  model/        Pure algebraic domain types, state machines, math formulas (ZERO DB/HTTP I/O)
  service/      Database reads/writes, transactional consistency, and storage calls
  views/        React screens (List + RecordDrawer using platform UI kit; no DB/service imports)
  public.ts     Explicit cross-module contract (the ONLY file other modules may import)
```

## 2.1 Name fields

`name` is the short name on every UI surface. `full_name` is the legal name used on printed documents, contracts, and e-invoices, falling back to `name` when empty. `code` is the machine identifier used for backend links and is hidden on UI except the document codes the money drawer and `Phải thu` subtable allow. No table keeps a second short-name column. The employee table drops `short_name`; its old `name` becomes `full_name`, its old `short_name` becomes `name`, and the seed and sidebar read `name`.

## 3. UI list + drawer contract

All layout rules, responsive breakpoints (`>= 1024px` desktop and `390px` standalone floor phone views), design tokens, shared UI kit primitives, and screen-by-screen list/drawer specifications are owned by [docs/designs/ui-list-drawer-contract.md](../designs/ui-list-drawer-contract.md).

Implementation delivery stages, the six mandatory UI states, and the three Definition of Done gates are owned by [docs/designs/frontend-feature-map.md](../designs/frontend-feature-map.md).

* **Testability**: Place stable `data-testid` attributes on interactive elements for Playwright specs and `scripts/control-v3.mjs`.
