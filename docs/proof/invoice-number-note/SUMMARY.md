# Invoice number note — proof summary

Branch `feat/invoice-number-note` from `main` (`69c80c8d`). Implements Sếp's
rule: invoices stay outside the app (no document, date, or file) — every
entity that holds the `invoiced` boolean (`sales_order`, `purchase_order`,
`print_job`) gains one optional invoice number note (`invoice_number` /
`invoiceNumber`, nullable text) recorded alongside the flag.

## Behavior

- Sales `POST /api/sales/orders/:id/invoiced`, purchase
  `POST /api/purchase/orders/:id/invoiced` and
  `POST /api/purchase/print-jobs/:id/invoiced` accept an optional
  `invoiceNumber` (trimmed string or null). `invoiced = false` always clears
  the note to NULL; `invoiced = true` with no key keeps the stored note.
  Every note change writes one `change_log` row (`field =
  'invoice_number'`).
- Read views return the note: sales order view/workspace, purchase order and
  print job views/records, money receivables and payables boards, and the
  sales, receivable, and payable CSV exports (new `Số hóa đơn` column).
- UI: the sales order drawer shows an optional `Số hóa đơn` input next to
  the invoice toggle; the purchase order drawer shows the same input next
  to its checkbox; the money receivables table lets accountant/director
  enter the note when marking invoiced; the payables table displays each
  stored note.

## Files

- New: `drizzle/0060_invoice_number_note.sql` (three additive `ALTER
  TABLE ... ADD COLUMN invoice_number text`, zero data loss),
  `docs/proof/invoice-number-note/SUMMARY.md`.
- Changed: `src/modules/{sales,schema,supply/schema}.ts`,
  `src/modules/sales/{model/order,service/order-view,service/orders,service/extras,views/sales-intent,views/OrderWorkspacePanel,views/frame,views/SalesFrame}.ts(x)`,
  `src/modules/supply/service/{purchase-order-types,purchase-order-records,purchase-order-lifecycle,print-jobs,payables}.ts`,
  `src/modules/purchase/{service/orders,service/print-jobs,service/views,views/types,views/PurchasePage,views/PurchaseOrderViewDrawer}.ts(x)`,
  `src/modules/cash/model/board.ts`,
  `src/modules/money/{service/receivables,service/payables,views/MoneyPage,views/commands,views/post,views/receivable/Table,views/payable/Table}.ts(x)`,
  `src/labels/labels.ts` (regenerated via `pnpm labels`:
  `invoice/invoice_number` = `Số hóa đơn`),
  `docs/business/{glossary,money}.md` (§10 rule updated, `money.md` §5
  note), `.agents/skills/verify-baobivanphat-v3/features/{sales,purchase,money}.md`
  (`sales-invoice-note`, `po-invoice-note`, `cash-invoice-note`),
  `tests/unit/d1-migrate-production.test.ts` (`NEWEST` + 0060).
- Retired: nothing.

## Proof (all measured on this branch)

- `pnpm check:fast` — exit `0` (comments, architecture, labels, refusal
  codes, features, binding types, typecheck, lint, build all pass;
  `artifacts/invoice-number-note/check-fast.log`).
- `pnpm exec vitest run <8 affected files> --maxWorkers=1` — 8 files, 118
  tests passed, including new persistence/trim/clear cases for the sales,
  purchase-order, and print-job toggles plus the `invoice_number`
  `change_log` entry
  (`artifacts/invoice-number-note/vitest-invoice-number.log`).
- `ALLOW_LOCAL_E2E=1 pnpm test:e2e tests/e2e/sales.spec.ts` — exit `0`, 5
  passed: accountant fills `0001234` into the new input, toggles
  `Đã xuất hóa đơn`, the row shows the flag plus the number, and a fresh
  reload re-reads both (`artifacts/invoice-number-note/e2e-sales.log`).
- No-regression reruns, all exit `0`: `money.spec.ts` (8 passed),
  `purchase.spec.ts` (4 passed), `table-csv-export.spec.ts` (1 passed).
- `control-v3 doctor` — exit `0`, `usable: true`, 61 migrations applied, 0
  pending (`artifacts/invoice-number-note/doctor.json`).
- `control-v3 console /sales` — exit `0`, no console errors, no page
  errors; `control-v3 network-log /sales` — exit `0`, no failed requests.
- Migration 0060 applied to a fresh local dev DB via
  `node scripts/db-migrate.mjs`: `applied 0060_invoice_number_note.sql
  (3 statements)`.

## Artifacts (`/home/huy/dev/artifacts/baobivanphat-v3/invoice-number-note/`)

- `before-invoice-number-note.png` / `after-invoice-number-note.png`
  (1920x1080: drawer row `Chưa xuất` → `Đã xuất hóa đơn · 0001234` with the
  stored number in the input), `doctor.json`, `doctor.exit`,
  `check-fast.log`, `vitest-invoice-number.log`, `e2e-sales.log`,
  `dev-server.log`, plus control-v3 raw outputs (PNG + ARIA JSON + exit
  files, console and network-log JSON).

## Teardown

Worktree dev server on :5173 killed, port answers `000`, no vite/cf
processes remain. Real `.cloudflare/state` in the main checkout untouched
(seed + migration ran only on the disposable worktree dev state and
`state-e2e`).

## CI history

- Awaiting the first `synchronize` run on the PR head SHA.
