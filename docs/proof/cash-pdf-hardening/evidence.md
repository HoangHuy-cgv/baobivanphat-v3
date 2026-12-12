# Cash and PDF hardening (X-42b68cc856, F-90ec87a91c, X-574ce48ba6)

Base: `3b4bc16` on `origin/main`. Branch: `fix/cash-pdf-hardening`. No merge, no push to main, no deploy.

## Measured before (tests added first, run on base code)

Command: `pnpm exec vitest run src/modules/money/service/transfers.test.ts src/modules/money/service/blowing-sales.test.ts src/modules/sales/views/sales-pdf-model.test.ts -t "X-42b68cc856|F-90ec87a91c|X-574ce48ba6"`

Result: 3 failed.

- X-42b68cc856: two stale cancels of one transfer both fulfilled (`expected 1 fulfilled, got 2`).
- F-90ec87a91c: invoice toggle on the 2026-09 sale succeeded after the month close row was inserted.
- X-574ce48ba6: quotation appendix `imageUrl` was `/api/inventory/photos/delivery-photo-...png`.

## Fixes and proving tests

1. X-42b68cc856 transfer cancel CAS. `src/modules/cash/service/transfers.ts`: the cancel is now one conditional update (`where id = ? and state = ?` on the prior state) gated by `runChanges(...) === 1`; the loser throws `invalid_voucher_state` and writes no `change_log` row. Test: `stale concurrent cancel fails cleanly and logs one reversal (X-42b68cc856)` in `src/modules/money/service/transfers.test.ts` — one fulfilled, one rejected with `invalid_voucher_state`, exactly one `posted -> cancel` change_log row.
2. F-90ec87a91c closed-month invoice toggle. `src/modules/money/service/blowing-sales.ts`: `toggleFilmSaleInvoiced` now calls `assertBlowingMonthOpen(env, "blowing_machine", current.createdAt)` after the posted check, same rule as update and cancel; the refusal code `settled_month_locked` renders the existing Vietnamese label. Test: `refuses invoice toggle in a closed blowing month and writes nothing (F-90ec87a91c)` in `src/modules/money/service/blowing-sales.test.ts` — open-month toggle succeeds, closed-month toggle returns 400 `settled_month_locked`, the row and change_log count are unchanged.
3. X-574ce48ba6 PDF design whitelist. `src/modules/sales/views/sales-pdf-model.ts`: `designAppendix` and `orderProductAppendices` now print only keys that pass `printableDesignFileKey`: a stored `design-file-` key (single segment, via `isStoredDesignFile`) or a legacy `design/` key with no empty or `.` segment; keys containing `..`, backslash, `%`, or whitespace are skipped. Test: `skips non-design-file keys and prints only real design files (X-574ce48ba6)` in `src/modules/sales/views/sales-pdf-model.test.ts` — a media key, an https key, and a `design/../` traversal key produce no appendix; a real `design-file-<uuid>.png` and a legacy `design/mau.png` still print; mixed order lines print only the real design file.

## Measured after

- Targeted: `pnpm exec vitest run` on the three files above = 3 files, 34 tests passed.
- `pnpm check` = 17/17 pass (the first local run flaked only in the pre-existing `tests/unit/control-v3-isolated.test.ts` doctor-seeded tests, which pass individually and passed on the rerun; that file is untouched by this PR). Full vitest in that green run: 161 files, 1553 passed, 3 skipped.
- Local full-run log kept outside the repo at `/tmp/opencode/cash-pdf/check1.log` on the author machine.

## Not fixed here (flagged)

- `src/modules/sales/service/uploads.ts` `resolveDesignFileKey` still stores arbitrary non-design keys on orders and quotations. This PR stops the PDF from printing them; rejecting them at write time is a separate product decision.
- `src/modules/purchase/views/purchase-pdf-model.ts` has the same print-any-key shape for purchase and silk-job appendices. It is outside the assigned sales finding and was not changed.
