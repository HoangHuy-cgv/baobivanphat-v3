# E2E shard rebalance + junk audit (PR #434 follow-up)

## Measured baseline (PR #434, run 48336799734, `--shard=i/4`)

| Shard | Tests | Test time | Job time |
| ----- | ----- | --------- | -------- |
| 1/4   | 23    | ~102s     | 2m38s    |
| 2/4   | 17    | ~199s     | 4m12s    |
| 3/4   | 12    | ~66s      | 1m56s    |
| 4/4   | 15    | ~102s     | 2m53s    |

Per-test seconds come from the list-reporter output of that run, summed per
spec file (67 tests, 479s total). Shard 2/4 carried the three heaviest single
specs (production-board 55.7s, product-master 23.6s, pdf-download 20.2s).

## New pinned split (`scripts/e2e-shards.mjs`, greedy partition)

| Shard | Test time (measured) | Expected job time* |
| ----- | -------------------- | ------------------ |
| 1/4   | 119.6s               | ~2m55s             |
| 2/4   | 119.7s               | ~2m55s             |
| 3/4   | 119.7s               | ~2m55s             |
| 4/4   | 119.8s               | ~2m55s             |

\* Job time = test time + ~55s setup/boot overhead observed on PR #434.

Shard contents (spec: measured seconds):

- 1/4: production-board 55.7, partner-master 20.2, inventory 14.2,
  offline-graceful 10.0, purchase-invoice-autosave 8.1, material-master 5.4,
  purchase-drawer-money 3.6, purchase-tui-ngcs-guard 2.4
- 2/4: sales 46.7, product-master 23.6, blowing-month-close 15.4,
  film-trades 10.2, purchase-validation 8.1, delivery 5.6,
  employee-master 4.7, sales-edit-history 3.4, first-sign-in 2.0
- 3/4: purchase 37.0, print-sheets 27.5, partner-authority 16.8,
  toolbar-single-row 12.0, catalog-screen-access 9.2, tool-charge 7.6,
  order-pdf-polish-proof 4.7, sign-in-lockout 2.8, money-opening-balances 2.1
- 4/4: quotations 34.2, money 29.1, pdf-download 20.2, product-bom 11.6,
  print-tool-master 8.7, purchase-drawer-sync 7.1, concurrent-edit 3.7,
  ui-tbl-skip-meta 3.1, table-csv-export 2.1

Coverage invariant: every `tests/e2e/*.spec.ts` appears exactly once
(`node scripts/e2e-shards.mjs --check`, `tests/unit/e2e-shards.test.ts`).

## Junk/obsolete audit verdict: no removals

- No `test.skip` / `test.fixme` / `test.only` anywhere in `tests/e2e/`.
- No spec references a removed feature; every tag (@A1…@Y13, @CSV1/2,
  @OFFLINE, @P1…@P7) maps to a live flow.
- Closest calls, both kept with coverage intact elsewhere NOT duplicating:
  - `production-board` "stock work order creates…" (6.6s) vs "…rereads
    its order and stock after reload" (8.9s): the first owns the scrap
    deduction + finished-drawer layout assertions; the second owns
    reload persistence. Distinct assertions, both kept.
  - `money.spec` @Y10 navigation tests (tabs read, /blowing KPI cards,
    draft-link receive flow, /money+/blowing refusals): distinct
    assertions (positive read vs refusal vs voucher flow). Kept.
  - `pdf-download` (download bytes are vector PDF) vs `print-sheets`
    (preview drives all 8 sheets + print iframe): preview vs download.
    Kept.
  - `toolbar-single-row` @CSV2 (layout) vs `table-csv-export` @CSV1
    (BOM download content): layout vs content. Kept.
  - `ui-tbl-skip-meta` e2e (runtime focus/metadata) vs
    `tests/unit/ui-tbl-skip-meta.test.ts` (source-string guard): different
    levels. Kept.
- Net effect of the audit: 0 tests removed, 0 assertions weakened. The
  whole time saving comes from rebalancing, not from cutting coverage.
