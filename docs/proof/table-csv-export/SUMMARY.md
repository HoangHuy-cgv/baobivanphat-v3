# Table CSV export — proof summary

Branch `feat/table-csv-export` from `main` (`f2ab48e5`). One `Xuất CSV` button
(`action/export_csv`, glossary §28) above every main list table on Sales,
Money (ledger, receivables, payables, accounts, Máy thổi cash + documents),
Purchase (order, silk, stock tabs), and Inventory (stock balance, delivery
candidates, delivery notes, scrap sales). Each button downloads every
currently filtered row (all pages) as UTF-8 BOM `.csv`: RFC 4180 escaping,
`= + - @` formula-injection neutralization, raw values, Vietnamese headers.
Zero new npm dependencies. Whoever can view a screen can export it.

## Files

- New: `src/modules/platform/views/csv.ts` (`toCsv`, `escapeCsvCell`,
  `downloadCsv`), `src/modules/platform/views/ExportCsvButton.tsx`;
  exports via `src/modules/platform/public.ts`.
- Wired into 13 tables: `SalesFrame`, money `ledger/receivable/payable/
  accounts/blowing Table` + `blowing/DocumentsTable`, purchase
  `Order/Stock/Silk` tabs, `InventoryPage` stock table, `DeliveryPanel`
  (2 tables), `ScrapSalePanel`.
- Label: `docs/business/glossary.md` + regenerated `src/labels/labels.ts`
  (`pnpm labels`).
- Contract: `docs/tech/module-spec.md` (§2 CSV export bullet).
- Feature map: `table-csv-export` sub-feature + measured drive in
  `sales.md`, `money.md`, `purchase.md`, `inventory.md`, `blowing.md`.
- Tests: `tests/unit/csv-export.test.ts` (BOM, CRLF, RFC 4180, nulls,
  formula neutralization), `tests/e2e/table-csv-export.spec.ts` (`@CSV1`:
  seeds an order on `/sales`, clicks export, asserts `.csv` download with
  BOM, header row, and the seeded customer name).

## Proof (all measured on this branch)

- `pnpm check:fast` — exit `0` (comments, architecture, labels, refusal
  codes, features, binding types, typecheck, lint, build all pass).
- `pnpm exec vitest run tests/unit/csv-export.test.ts
  tests/unit/bundle-splitting.test.ts --maxWorkers=2` — 16 passed
  (bundle entry chunk stays split, regression ceiling green).
- `ALLOW_LOCAL_E2E=1 pnpm test:e2e tests/e2e/table-csv-export.spec.ts` —
  exit `0`, 1 passed (3.5 s).
- `control-v3 doctor` — exit `0`, `usable: true`
  (`artifacts/table-csv-export/doctor.json`).
- `control-v3 open` with `--expect-text "Xuất CSV"` — exit `0` on
  `/sales`, `/money`, `/purchase`, `/inventory` (empty dev stock asserted
  explicitly), `/blowing`.
- `control-v3 console` — exit `0`, no page errors, on `/sales`, `/money`,
  `/purchase`, `/inventory`.
- `control-v3 network-log` — exit `0`, no failed requests, on `/sales`,
  `/money`, `/purchase`.

## Artifacts (`/home/huy/dev/artifacts/baobivanphat-v3/table-csv-export/`)

- `doctor.json`, `sales-before-1920x1080.png` (main, no button),
  `sales-after-1920x1080.png` (populated table + Xuất CSV),
  `money-after-1920x1080.png`, `purchase-after-1920x1080.png`.

## Teardown

Dev servers on :5175/:5176 killed, port 5175 answers `000`, no vite
processes remain, `feat/table-csv-export` worktree never created; the
temporary `main` before-screenshot worktree was removed with
`git worktree remove --force` + `prune`.

## CI history

- Run `47550896579` (head `a839c34c`): scope/check/browser 3/3/
  browser_gate green; `evidence` failed only on PR body wording (the
  `docs/proof/` path was wrapped in backticks so the gate could not see
  it). Fixed the `Bằng chứng` line via REST PATCH (verified locally with
  `PR_UI=true node scripts/check-pr-evidence.mjs` → `evidence OK`) and
  recorded here; awaiting the fresh synchronize run.
