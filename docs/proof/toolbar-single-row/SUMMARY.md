# Toolbar single row + Xuất CSV — proof summary

Branch `fix/money-500-toolbar-row` from `main` (`74f0c88e`). The `Xuất CSV`
button moved out of each table's `catalog-section` and into the screen's page
toolbar, beside search and the primary action. At desktop width the toolbar
stays on one row: search shrinks, actions never clip, no horizontal page
overflow. Covers Sales, Purchase (order/silk/stock tabs), Inventory (stock,
delivery candidates/notes, scrap), Money (cashbook, receivable, payable,
accounts), Blowing (cash, documents) and Kho Máy thổi.

## /money HTTP 500

Reproduced with `node scripts/control-v3.mjs snapshot /money`: the page showed
the error boundary and `/api/money/board` answered 500. Root cause was
environmental: the local dev database was two migrations behind. Running
`node scripts/db-migrate.mjs` applied `0059_account_opening_balance.sql` and
`0060_invoice_number_note.sql`; `/money` then loaded with heading "Tài chính",
no page errors, and no failed requests. No code defect was found for the 500.

## Files

- `src/modules/platform/views/ExportCsvButton.tsx` — button only; the flex
  wrapper and `margin-bottom` are gone.
- `src/modules/platform/public.css` — `@media (min-width: 1280px)` keeps
  `.catalog-toolbar` and `.catalog-toolbar__actions` on one row; search is
  `flex: 1 1 200px; min-width: 96px`; buttons and seg-groups never shrink.
- `src/modules/money/views/money.css` — the same one-row contract for
  `.money-filter` and `.money-filter__tools`.
- Export definitions moved into named components next to their tables:
  `SalesExport`, `OrderPurchaseExport`, `SilkPurchaseExport`,
  `StockPurchaseExport`, `LedgerExport`, `ReceivableExport`, `PayableExport`,
  `AccountsExport`, `BlowingExport`, `BlowingDocumentsExport`,
  `StockBalanceExport`, `DeliveryCandidatesExport`, `DeliveryNotesExport`,
  `ScrapSaleExport`.
- Hosts now render the export inside the toolbar:
  `SalesFrame`, `PurchasePage`, `MoneyPage`, `BlowingPage`, `InventoryPage`,
  `DeliveryPanel`, `ScrapSalePanel` (bare mode).
- Contract: `docs/tech/module-spec.md` §2 CSV export bullet.
- Feature map: `sales.md`, `purchase.md`, `inventory.md`, `money.md`,
  `blowing.md` now name the toolbar row and `@CSV2`.
- New test: `tests/e2e/toolbar-single-row.spec.ts` (`@CSV2`) checks 15
  screen/tab surfaces at 1280×800: toolbar `flex-wrap` is `nowrap`, bar
  height ≤ 44px (one ~40px row), every control shares one row band
  (`rowBands == 1`), no control label wraps onto two lines
  (`wrappedControls == []`), no bar horizontal overflow, CSV rect inside the
  bar, and no page horizontal overflow.

## Proof (measured on this branch)

- `pnpm check:fast` — exit 0 (comments, architecture, labels, refusal codes,
  features, binding types, typecheck, lint, build).
- `pnpm exec vitest run tests/unit/csv-export.test.ts
  tests/unit/shell-responsive-nav.test.ts tests/unit/ui-page-titles.test.ts
  tests/unit/bundle-splitting.test.ts` — 4 files, 32 passed, 2 skipped.
- `ALLOW_LOCAL_E2E=1 pnpm test:e2e tests/e2e/toolbar-single-row.spec.ts
  tests/e2e/table-csv-export.spec.ts tests/e2e/money.spec.ts` — 10 passed
  (toolbar `@CSV2` 16.9s + `@CSV1`/money journey 1.0m), including the
  delivery-notes step; the fixture runtime guard fails on any
  console.error or HTTP 5xx across all audited routes.
- Toolbar measurement at 1280×800 and 1440×900: every audited surface has
  one row band (`rowBands == 1`), no wrapped control labels
  (`wrappedControls == []`), `scrollWidth == clientWidth` on the document,
  no clipped controls.
  `measure-1280.json`, `measure-1440.json` (6 top-level routes each),
  `measure-tabs-1280.json`, `measure-tabs-1440.json` (purchase
  order/silk/stock + money receivable/payable/accounts), and
  `measure-subviews-1280.json`, `measure-subviews-1440.json` (inventory
  delivery, scrap, blowing-inventory, delivery notes).
- `control-v3 console /money` — no page errors; only React DevTools info.
- `control-v3 network-log /money` — empty failed-request list; the E2E
  runtime guard also fails on any HTTP 5xx across all audited routes.

## Artifacts (`/home/huy/dev/artifacts/baobivanphat-v3/toolbar-row-2026-12-06/`)

- `sales`, `purchase-tab-order`, `purchase-tab-silk`, `purchase-tab-stock`,
  `inventory`, `inventory-view-delivery`, `inventory-view-scrap`,
  `money-tab-cashbook`, `money-tab-receivable`, `money-tab-payable`,
  `money-tab-accounts`, `blowing`, `blowing-documents`,
  `blowing-inventory` — each at 1280×800, PNG + snapshot JSON (all `.exit`
  files read `0`; none contain `1`).
- 1440×900 PNG + JSON: `money-tab-cashbook`
  (`...-2026-12-06T05-39-02-555Z`), `inventory-view-delivery`
  (`...-2026-12-06T05-39-21-778Z`), `inventory-view-delivery-notes`
  (`...-2026-12-06T05-39-35-020Z`; a byte-identical-JSON recapture at
  `...-05-39-37-198Z` is also kept).
- `measure-1280.json`, `measure-1440.json`, `measure-tabs-1280.json`,
  `measure-subviews-1280.json` (plus `measure-tabs-1440.json` and
  `measure-subviews-1440.json` covering the same tabs/subviews at 1440×900).
- `inventory-view-delivery-notes-1280x800-2026-12-06T05-39-22-550Z.json`
  and `inventory-view-delivery-notes-1440x900-2026-12-06T05-39-35-020Z.json`
  — delivery-notes toolbar: `rowBands == 1`, `wrappedControls == []`,
  `csvInsideBar == true`, no document overflow.
