# Opening cash balances — proof summary

Branch `feat/opening-cash-balances` from `main` (`5c59337b`). Implements the
stored opening balance per account from `docs/business/money.md` §1.4 and
closes the `docs/BACKLOG.md` row: one `account_opening_balance` row per
account (`sacom`, `acb`, `vietcom`, `cash`, default `0`), served on the
`/money` board as `openingBalance`, with `balance = openingBalance +
inTotal - outTotal`. Director and accountant set it through a new
`PUT /api/money/opening-balances/:account` endpoint (new
`set_opening_balance` permission; sales/warehouse/workshop get `403`), and
through the accounts tab inline form; every change writes one `change_log`
row (`entity = 'account_opening_balance'`, `field = 'opening_balance'`).
The accounts CSV export gains one `Số dư đầu kỳ` row per account.

## Files

- New: `drizzle/0059_account_opening_balance.sql` (table + `CHECK`s + seed
  of the four zero rows), `src/modules/cash/service/opening-balances.ts`
  (`parseOpeningBalance`, `listOpeningBalances`, `setOpeningBalance`),
  `src/modules/money/service/opening-balances.ts` (list/set routes),
  `tests/e2e/money-opening-balances.spec.ts`.
- Changed: `src/modules/cash/schema.ts`,
  `src/modules/cash/model/{voucher,board}.ts` (+ `invalid_opening_balance`,
  `AccountBalance.openingBalance`, `accountBoard` third parameter),
  `src/modules/cash/public.ts`,
  `src/modules/platform/model/change-log.ts` (new entity),
  `src/modules/access/model/permissions.ts` (`set_opening_balance`:
  director + accountant),
  `src/modules/money/{routes,service/board}.ts`,
  `src/modules/money/views/{accounts/Table,MoneyPage,commands,post,labels}.tsx?ts`,
  `docs/business/{money,roles,glossary}.md`, `docs/BACKLOG.md` (row
  deleted), `.agents/skills/verify-baobivanphat-v3/features/money.md`
  (`cash-opening-balance` + measured drive), `src/labels/labels.ts`
  (regenerated via `pnpm labels`: `field/opening_balance`,
  `action/set_opening_balance`, `error/invalid_opening_balance`).
- Retired: nothing. Zero data loss: migration 0059 is additive with
  `DEFAULT 0` and `INSERT OR IGNORE` seed rows.

## Proof (all measured on this branch)

- `pnpm check:fast` — exit `0` (comments, architecture, labels, refusal
  codes, features, binding types, typecheck, lint, build all pass).
- `pnpm exec vitest run src/modules/cash src/modules/money --maxWorkers=2` —
  22 files, 165 tests passed (board math with openings, opening-balance
  validation/permissions/change_log, board service, RBAC deny-default,
  lens/commands/labels).
- `ALLOW_LOCAL_E2E=1 pnpm test:e2e tests/e2e/money-opening-balances.spec.ts` —
  exit `0`, 1 passed: accountant fills the cash opening form on
  `/money?tab=accounts`, the cell shows `1.500.000`, reload keeps the
  opening and the computed balance, the board API returns
  `{ openingBalance, balance }`, and the accounts CSV downloads with BOM
  and a `Số dư đầu kỳ` row.
- `ALLOW_LOCAL_E2E=1 pnpm test:e2e tests/e2e/money.spec.ts` — exit `0`,
  8 passed (no regression on the money hub).
- `control-v3 doctor` — exit `0`, `usable: true`, 60 migrations applied,
  0 pending (`artifacts/opening-cash-balances/doctor.json`).
- `control-v3 console` — exit `0`, no console errors, no page errors, on
  `/money?tab=accounts`.
- `control-v3 network-log` — exit `0`, no failed requests, on
  `/money?tab=accounts`.
- `control-v3 snapshot "/money?tab=accounts"` with the opening-set drive
  (accountant: click first account row, fill
  `money-opening-amount-sacom=2000000`, save, expect `2.000.000` and
  `Số dư đầu kỳ`) — exit `0`, before/after PNG pair written.
- Migration 0059 applied to a fresh local DB via `node
  scripts/db-migrate.mjs`: `applied 0059_account_opening_balance.sql (2
  statements)`.

## Artifacts (`/home/huy/dev/artifacts/baobivanphat-v3/opening-cash-balances/`)

- `doctor.json`, `money-accounts-before-1920x1080.png` (main: no
  `Số dư đầu kỳ` column), `money-accounts-after-1920x1080.png` (branch:
  new column with the stored `2.000.000` opening), plus the `before/` and
  `after/` control-v3 raw outputs (PNG + ARIA JSON + exit files, console
  and network-log JSON).

## Teardown

Branch dev server on :5173 killed, port 5173 answers `000`, no vite/cf
processes remain. Real `.cloudflare/state` in the main checkout untouched
(view-only before-shot; seed + migration ran only on the disposable
worktree dev state and `state-e2e`).

## CI history

- Awaiting the first `synchronize` run on the PR head SHA.
