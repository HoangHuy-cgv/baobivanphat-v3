# PR-11 — runChanges helper (non-cash first)

Measured on head of `feat/runchanges-helper`, base `main` 90f0005:

- `grep -rn "changes?:" src --include="*.ts"`: 24 before -> 4 after
  (remaining 4 are cash: `blowing-close.ts` x1, `vouchers.ts` x3, untouched).
- `grep -rn "meta?.changes" src --include="*.ts"`: 15 before -> 4 after (cash only).
- New platform helpers `runChanges` / `runBatchChanges` + exported `RunResult`
  in `src/modules/platform/service/idempotency.ts`, re-exported from
  `platform/public.ts`. Migrated: supply receipts, sales confirm/cancel/
  deliveries, production orders/stages (+ `batchChanges` removed from
  production `context.ts`).
- Vitest affected (platform idempotency + sales service + production service
  - supply): 21 files, 156 tests pass, including new
    `idempotency.test.ts` (4 tests).
- TLC owning model re-run (covered files changed):
  `OrderProductionDelivery` with `v2-fixed.cfg` — "Model checking completed.
  No error has been found", 129591 states generated, 30522 distinct states.
  Then `scripts/covered-code-hashes.json` refreshed for the 4 changed covered
  files (orders, stages, cancel, deliveries).
- `pnpm check:fast`: see PR body / evidence logs in
  `/tmp/out-baobivanphat-deslop-exec/pr-11/`.

Cash (`cash/service/vouchers.ts`, `blowing-close.ts`, `money/`) untouched.
Behavior unchanged: same `!== 1` claim checks, same batch indices.
