---
name: cash-voucher-invariants
description: " guard the cash-voucher (Phieu thu / Phieu chi) lifecycle of Bao Bi Van Phat v3 with TLA+ models and concurrency tests: approve, cancel, allocate/unlink, refund, and month-close under interleavings, partial failures, and retries. Use when touching voucher lifecycle code, before prod hardening, or to re-verify the guards."
---

# Cash Voucher Invariants

Formal verification and regression suite for the cash-voucher
(`Phiếu thu` / `Phiếu chi`) core flow: approve, cancel, allocate/unlink,
refund, and blowing-month close under concurrent operations. Business truth
is `docs/business/money.md`; this skill proves the code honors it when two
operators act at once.

## What is modeled

Three TLA+ specs in this directory, each mirroring the real discrete steps
(one TLA+ action per SQL statement, so every interleaving is explorable):

| Spec                   | Code path                                                                     | Invariants                                                                                                                                                                |
| :--------------------- | :---------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `CashVoucherRefund`    | `refunds.ts` create, `voucher-lifecycle.ts` approve, `refund-credit.ts` guard | `PostedNeverOver`: posted refunds never exceed the credit; `QuietNeverOver`: at quiescence neither do live drafts                                                         |
| `CashVoucherAllocate`  | `voucher-posted-allocation.ts` allocate                                       | `VoucherCapOK`: lines never exceed the voucher amount, in every state; `TargetQuietOK`: at quiescence never exceed the document payable                                   |
| `CashVoucherLifecycle` | `voucher-lifecycle.ts` approve/cancel, `blowing-close.ts` close               | `NoDoubleWin`: exactly one of approve/cancel wins; `CloseClean`: a close never commits over open drafts; `CountedRight`: a close counts every voucher posted in its month |

Each spec has a `Guards` constant. `Guards = TRUE` (the `*.cfg` files) is the
shipped code and must pass. The `*Broken.cfg` variants model the pre-fix
check-then-act code and must fail: a model that cannot reproduce the bug
proves nothing.

## Mechanisms the code uses

- Approve and cancel are one atomic `UPDATE ... WHERE state IN (...) AND
month-open AND line-fingerprint` (`transitionVoucherState` in
  `src/modules/cash/service/vouchers.ts`). Losers get `409 concurrent_edit`.
- Refund create and target-cap allocation are check, insert, recheck, and
  compensate on failure (`deleteVoucherRecord`, `deleteVoucherLineChecked`).
  The last checker to run always sees the full set, so the quiescent state
  honors every cap even though two writers can briefly exceed it.
- Order refund credit is gross-based: `order_paid`/`refundDue` are net of
  posted refunds, so `refundCreditFor` adds posted refunds back and
  subtracts posted-excluding-self plus draft/unapproved-excluding-self
  (`postedRefundsAgainst`/`pendingRefundsAgainst`). Each refund counts
  exactly once, so sequential tranches drain the credit exactly; the
  receipt branch keeps its own unallocated formula.
- Allocation against the voucher amount is one atomic guarded
  `INSERT ... SELECT ... WHERE` (`insertVoucherLineGuarded`), so receipt
  lines feeding `orderPaid` and Gate 1 never transiently exceed the amount.
- Month close is one atomic `INSERT ... SELECT` that recomputes revenue and
  cost from the tables at insert time and lands only with no close row and no
  open drafts in the month (`insertBlowingCloseAtomic`), followed by a
  TypeScript cross-check against `summarizeBlowing` that deletes the row and
  fails loud on disagreement.
- The SQL month `strftime('%Y-%m', datetime(created_at, 'unixepoch',
'+7 hours'))` equals `hoChiMinhMonth` (ICT is fixed UTC+7); the `computes
the ICT close month` test pins this over boundary instants.

## Run it

```bash
export PATH=/usr/lib/jvm/java-21-openjdk-amd64/bin:$PATH
TLA=~/dev/artifacts/tla/tla2tools.jar
cd .agents/skills/cash-voucher-invariants
java -cp "$TLA" tlc2.TLC -config CashVoucherRefund.cfg CashVoucherRefund.tla
java -cp "$TLA" tlc2.TLC -config CashVoucherAllocateGuard.cfg CashVoucherAllocate.tla
java -cp "$TLA" tlc2.TLC -config CashVoucherAllocateRecheck.cfg CashVoucherAllocate.tla
java -cp "$TLA" tlc2.TLC -config CashVoucherLifecycle.cfg CashVoucherLifecycle.tla
```

Then the automated guards (13 tests, each race reproduced concurrently via
`Promise.all` and each sequential rule locked in):

```bash
pnpm exec vitest run src/modules/money/service/cash-voucher-invariants.test.ts
```

`*-broken` configs must report a violated invariant; every other command
above must be green. After touching any file named in the table, re-run all
of the above plus `pnpm check:fast` before opening a PR.

## Known limits (out of scope, owned elsewhere)

- Allocation races against order cancel or supplier-document cancel belong
  to the Order and Supply flows; the model assumes targets stay valid.
- Partner deactivation between check and write is a Catalog race; the approve
  read is best-effort.
- Draft edits rely on the existing `updatedAt` stale-token guard, not on the
  CAS here.
- `inventory/service/scrap-sales.ts` still cancels voucher rows blindly; its
  stock-reversal ordering needs its own redesign, so it was left untouched.
- Film-sale and transfer writes use the sequential month-open check only;
  the close side is airtight regardless of their timing.
