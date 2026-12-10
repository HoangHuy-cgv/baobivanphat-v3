# Cash voucher invariants: formal verification and hardening

Scope: cash-voucher (`Phiếu thu` / `Phiếu chi`) lifecycle in `baobivanphat-v3`
before prod launch: approve, cancel, allocate/unlink, refund, and blowing-month
close under concurrent operations, interleavings, partial failures, and retries.
The parallel Order/Production/Delivery track is untouched.

## Bugs and drifts found (each reproduced before the fix)

Six races, all check-then-act (read, validate, then blind write), plus two
business-doc drifts:

1. Double approve of one `unapproved` payment posts twice (two `200`, two
   `state -> posted` change rows).
2. Concurrent approve and cancel of one `unapproved` payment both return
   `200`; the cancel silently reverts the approval.
3. Two concurrent refunds of 6M against a 10M credit both return `201`;
   non-cancel refund lines total 12M, breaking the section-4 rule that a
   draft refund already counts so the guard cannot be passed twice.
4. Two concurrent allocations of 6M from a 10M posted receipt both return
   `200`; allocated lines total 12M, breaking the section-1.1 cap.
5. Two concurrent supplier allocations of 4M against a 5.4M payable both
   stick; paid totals 8M.
6. Two concurrent unlinks of one allocation line both return `200`.
7. Doc drift: section 4 says refunds approve `unapproved -> posted`, but an
   accountant-created refund is a `draft` (initialVoucherState); fixed to
   `draft`/`unapproved` -> `posted`.
8. Doc drift: section 2.1 diagram says an accountant PC lands `unapproved
(today: posted)`; the parenthetical contradicts the spend-before-approval
   gate and is removed.
9. Multi-tranche double deduction (found after the hardening above):
   `readPaidAmountsForOrders` nets posted refunds out of `order_paid`, so
   `order.refundDue` is already net of posted refunds; `refundCreditFor`
   subtracted every non-cancel refund again, so a posted 6M tranche against
   a 10M credit left 0 instead of 4M, and a director-created posted refund
   over half the credit failed its own post-insert recheck.

## Fixes (production code)

- `transitionVoucherState` (`cash/service/vouchers.ts`): approve and cancel
  are one atomic `UPDATE ... WHERE state IN (...) AND month-open AND
line-fingerprint`. Losers get `409 concurrent_edit`. The month predicate
  uses the same ICT month the app uses, evaluated at write time, so a voucher
  can no longer slip into a closed month and a close can no longer land over
  a racing write.
- `insertVoucherLineGuarded`: allocation against the voucher amount is one
  atomic guarded `INSERT ... SELECT ... WHERE`, so receipt lines feeding
  `orderPaid`/Gate 1 never transiently exceed the amount.
- Refund create and document-payable allocation are check, insert, recheck,
  and compensate (`deleteVoucherRecord`, `deleteVoucherLineChecked`): the
  last checker always sees the full set, so the quiescent state honors every
  cap. Same refusal codes as before, no new codes.
- Order refund credit (`refund-credit.ts`) reconstructs the gross credit:
  `refundDue + postedRefunds - postedRefundsExcludingSelf -
pendingRefundsExcludingSelf` (`postedRefundsAgainst` /
  `pendingRefundsAgainst` in `cash/service/vouchers.ts`), so each posted
  refund counts once and sequential tranches drain the credit exactly.
  `listRefundTargets` reuses the same guard. The receipt (`cash_voucher`)
  branch is unchanged.
- `insertBlowingCloseAtomic`: month close is one atomic `INSERT ... SELECT`
  that recomputes revenue and cost from the tables at insert time and lands
  only with no close row and no open drafts in the month; a TypeScript
  cross-check against `summarizeBlowing` deletes the row and fails loud on
  disagreement.
- `deleteVoucherLineById` replaced at its call site by the checked variant;
  a second unlink now reports `voucher_not_found` instead of a false `200`.

## Proof

- TLA+ specs in `.agents/skills/cash-voucher-invariants/` (refund, allocate,
  lifecycle), one action per SQL statement. Broken variants (`*Broken.cfg`)
  violate `QuietNeverOver`, `VoucherCapOK`, `NoDoubleWin`, `CloseClean`, and
  `CountedRight`; fixed configs pass with the full state space explored
  (refund 47 states depth 9; allocate-guard 9 states depth 4; allocate-recheck
  12 states depth 5; lifecycle 1376 states depth 14; 0 states left on queue).
  Raw TLC transcripts live outside the repo per repo rules.
- `src/modules/money/service/cash-voucher-invariants.test.ts`: 13 tests.
  The 6 race tests fail on the pre-fix code (both-wins/over-cap) and pass
  after; 7 lock-in tests cover the sequential rules (credit consumed,
  sequential refund tranches to the exact remaining credit, a
  director-created posted tranche, closed-month refusal, double close,
  close totals with the odd-1d split, SQL ICT month equivalence).
- Suites: money + cash 214 passed, inventory 72 passed, `pnpm check:fast`
  fully green (format, comments, architecture, labels, refusal codes, proof
  logs, features, typecheck, lint, dead code, build).
