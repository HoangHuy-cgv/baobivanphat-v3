# Module architecture & UI specifications

Technical specification for `src/modules/*` components, view conventions, and UI contracts in Bao Bì Vạn Phát v3.

## 1. Directory layout & discovery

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

## 1.1 Name fields

`name`, `full_name`, and `code` are owned by [glossary.md §26](../business/glossary.md#26-name-fields).

## 1.2 File organization (cohesion & Locality of Behavior)

No hard line-count ceiling applies to source files. Avoid artificial file fragmentation or thin wrapper files created only to satisfy a line cap:

- **Colocation & lifecycle cohesion**: Keep things that change together in the same file (for example a drawer form with its local state, or a workflow state transition with its guards). Split a file only when it mixes **2 or more distinct lifecycles or actors** (such as list/read queries + workshop pricing + conversion orchestration, or HTTP request parsing + SQL batch writes + pure validation).
- **Pure `model/` vs I/O `service/` vs thin `views/`**: Pure domain invariants, state transitions, and math live in `model/` with zero DB/HTTP I/O; persistence transactions live in `service/`; React `views/` keep JSX shallow and move non-trivial state machines, parsers, or formatters into pure helpers.
- **Rule of three for shared helpers**: Extract a shared helper (into module local helpers or `platform/`) once a pattern appears in ≥ 3 call sites or represents a single-source-of-truth domain rule (e.g. `Asia/Ho_Chi_Minh` date formatting, money rounding, `textOrNull`, audit field recording). Avoid premature abstraction for 1–2 uses.
- **One list table**: every list screen renders inside `.catalog-section` through `CatalogTable` + `useTablePage` + `Pagination` from `src/modules/platform/public.ts` (fit-pagination via `useFitPagination` sizes `pageSize` and `--row-pad` to fit the viewport without vertical scroll; no `.table-wrap--scroll` and `.catalog-section .catalog-table-wrap` keeps `overflow-y: hidden`). `CatalogTable` owns the wrapper, `--row-pad`, and the empty-list row; a screen supplies an explicit `<colgroup>`, its header row, sliced rows, and a test id, and never copies the wrapper.
- **One declaration per wire shape**: a view type another module already publishes is imported from that module's `public.ts`, never restated.
- **No unreachable branch**: a branch the data model cannot produce is deleted, not kept as a fallback. A value that crosses a trust boundary keeps its validation.

## 2. UI list + drawer contract

A screen composes the shared components; it never restates their markup or rules. `Drawer` in
`src/modules/platform/views/Drawer.tsx` owns drawer chrome, footer actions, and the print icon;
`CatalogTable`, `useTablePage`, and `Pagination` own every list wrapper, fit-pagination, row rhythm,
and column alignment; `SmartDate` owns every rendered date, on screen and on print.

- **1-line row rhythm**: `.catalog-section .catalog-table` uses `table-layout: fixed` with an explicit `<colgroup>`. Header cells and standard body cells (`tbody tr:not([data-detail="true"]) td:not(.catalog-table__empty)`) enforce `white-space: nowrap; overflow: hidden; text-overflow: ellipsis` and `line-height: 21px`, carry `title` tooltips on truncated text cells, and use `.table-action-btn` (`height: 21px`) for inline row buttons. Expandable child rows in Money set `data-detail="true"` to opt out of single-line truncation.
- **URL `?page=` sync & reset**: `useTablePage` syncs the active page with the `?page=` query parameter (omitting `?page=1`) and resets to page 1 when the filter, search, or tab watch key changes.
- **Tokens & responsive breakpoint**: Layout, design tokens, and the mobile/narrow-viewport breakpoint (`@media (max-width: 900px)`) live in `src/modules/platform/public.css` and the components that read them (below 900px, toolbars stack, touch targets expand to 44px, and `.catalog-section .catalog-table` sets `min-width: 720px`). A rule a component cannot enforce is a review rule: a screen that copies a wrapper or formats a date by hand is a review defect. The module architecture check refuses an import that crosses a module boundary.

- **Screen headers**: Follow the `/sales` rule — keep page `h1` `sr-only` (accessible name checked by `tests/unit/ui-page-titles.test.ts`), place tabs/filters/CTA on row 1, and omit `(N)` badge counts on tab labels.
- **Testability**: Place stable `data-testid` attributes on interactive elements for Playwright specs and `scripts/control-v3.mjs`.
- **CSV export**: Every main list table carries one `Xuất CSV` button (`action/export_csv` in `docs/business/glossary.md`) inside the screen's page toolbar, beside its search and primary action, built from `ExportCsvButton` + `downloadCsv` in `src/modules/platform/views/csv.ts` (exported through `src/modules/platform/public.ts`). The toolbar keeps one row at desktop width (`@media (min-width: 1280px)`: no wrap, search shrinks, actions never clip), proved by `tests/e2e/toolbar-single-row.spec.ts` (`@CSV2`). The export downloads every currently filtered row (all pages, not just the visible page) as a UTF-8 BOM `.csv` that opens cleanly in Excel with Vietnamese diacritics: RFC 4180 escaping, spreadsheet formula-injection neutralization (`=`, `+`, `-`, `@`), raw values (ISO dates, integer đồng), and Vietnamese headers from the glossary. Whoever can view the screen can export it — no extra role gate beyond the existing screen access. Zero heavy external npm dependency, so the entry bundle budget in `tests/unit/bundle-splitting.test.ts` stays green.
