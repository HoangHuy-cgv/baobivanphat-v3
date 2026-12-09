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
9. Order-target refund credit double-deducts posted refunds: `refundDue`
   already nets them (`orderPaid` subtracts posted refunds), yet the guard
   subtracted all non-cancel refund lines again, so a 10M credit with a 6M
   posted refund read 0 remaining instead of 4M and blocked the second
   tranche. Fixed by counting only pending (`draft`/`unapproved`) lines on
   the order path; the PT path is unchanged.
10. Director direct-refund 50% cap: a Director-created refund posts
    immediately, so the post-insert recheck compared the amount against the
    already-reduced credit and rejected any direct refund above half the
    remaining credit (7M or the full 10M on a 10M credit both refused with
    `over_refund_exceeds_credit`). The pre-check and the approve path were
    already correct because they validate before the state flips. Fixed by
    comparing the amount against the credit computed as if the voucher
    itself were absent (the ERPNext Payment Entry convention: validate
    against the outstanding, never penalize an entry for its own posting),
    while the unfloored remainder still voids whichever racer
    over-commits the credit.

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
  cap. Same refusal codes as before, no new codes. The order-target recheck
  of an immediately-posted (Director) refund uses `postedOrderRefundCredit`
  (`refund-credit.ts`): the unfloored overpayment minus other live lines
  plus the own amount, i.e. the credit as if the voucher were absent; the
  draft and PT-target rechecks are unchanged (already exclude-own).
- `insertBlowingCloseAtomic`: month close is one atomic `INSERT ... SELECT`
  that recomputes revenue and cost from the tables at insert time and lands
  only with no close row and no open drafts in the month; a TypeScript
  cross-check against `summarizeBlowing` deletes the row and fails loud on
  disagreement.
- `deleteVoucherLineById` replaced at its call site by the checked variant;
  a second unlink now reports `voucher_not_found` instead of a false `200`.

## Proof

- TLA+ specs in `.agents/skills/cash-voucher-invariants/` (refund,
  refund-direct, allocate, lifecycle), one action per SQL statement. Broken
  variants (`*Broken.cfg`) violate `QuietNeverOver`, `QuietKeepsCovered`,
  `VoucherCapOK`, `NoDoubleWin`, `CloseClean`, and `CountedRight`; fixed
  configs pass with the full state space explored (refund 47 states depth 9;
  refund-direct 23 states depth 7, full-credit boundary 23 states depth 7;
  allocate-guard 9 states depth 4; allocate-recheck 12 states depth 5;
  lifecycle 1376 states depth 14; 0 states left on queue). Raw TLC
  transcripts live outside the repo per repo rules.
- `src/modules/money/service/cash-voucher-invariants.test.ts`: 20 tests.
  The 6 race tests fail on the pre-fix code (both-wins/over-cap) and pass
  after; the 3 Director direct-refund tests fail on the pre-fix code (400
  past half the credit) and pass after; 11 lock-in tests cover the
  sequential rules (credit consumed, second tranche after a posted refund,
  concurrent second tranches capped, closed-month refusal, double close,
  close totals with the odd-1d split, SQL ICT month equivalence, Director
  over-credit refusal with rollback, whole unallocated receipt refund,
  concurrent Director and Director-vs-staff races capped).
- Suites: money + cash 214 passed, inventory 72 passed, `pnpm check:fast`
  fully green (format, comments, architecture, labels, refusal codes, proof
  logs, features, typecheck, lint, dead code, build).
