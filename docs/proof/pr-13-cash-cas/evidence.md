# PR-13 — cash CAS migration to runChanges (draft, stacked on PR-11)

Measured in worktree `baobivanphat-v3-cash-cas`, base `feat/runchanges-helper`
head `32cf4aa8df7e6a1076c31e8c29345a6f314e9fc2` (PR #464, not yet merged):

- Baseline before migration: the 8-file cash CAS vitest set (platform
  idempotency, cash voucher migration, money vouchers / vouchers-approval /
  cash-voucher-invariants / blowing-close / blowing-close-proof /
  blowing-payouts) — 8 files, 90 tests pass. Baseline file hashes in
  `/tmp/out-baobivanphat-deslop-exec/pr-13/baseline-hashes.txt`
  (vouchers.ts `3a9ff9e3...`, blowing-close.ts `6b689eba...`).
- Migrated 4 callsites to `runChanges()` from `platform/public.ts`,
  preserving the `> 0` CAS-receipt check at each site:
  `cash/service/vouchers.ts` transitionVoucherState, insertVoucherLineGuarded,
  deleteVoucherLineChecked; `cash/service/blowing-close.ts`
  insertBlowingCloseAtomic. Blind `as unknown as { meta?: { changes?: number } }`
  casts removed.
- Grep `changes?:` in src: 4 before -> 0 after. Grep `meta?.changes` in cash:
  4 before -> 0 after (platform helper internals and out-of-scope
  catalog/sales sites unchanged).
- Same 8-file vitest set after migration: 8 files, 90 tests pass.
- `pnpm check:fast`: 16/16 pass. No TLC hash refresh needed — the two cash
  files are not entries in `scripts/covered-code-hashes.json` (that file
  lists legacy `money/` paths), so tla-freshness passes unchanged.
- This PR is DRAFT and stacked on `feat/runchanges-helper`; it must not
  merge before PR #464 lands and needs final sign-off.

After hashes: vouchers.ts `24ab771e...`, blowing-close.ts `289685e7...`
(covered-code-hashes.json unchanged `f8e2f82d...`). Full logs in
`/tmp/out-baobivanphat-deslop-exec/pr-13/`.
