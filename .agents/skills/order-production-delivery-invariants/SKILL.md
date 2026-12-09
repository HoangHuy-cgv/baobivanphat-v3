---
name: order-production-delivery-invariants
description: "Formally verify the Order (DH) ↔ Production work order (SX) ↔ Delivery note (PX) lifecycle of baobivanphat-v3 with TLA+ and TLC. Use when changing approval, stage reporting, close/cancel, delivery posting, order cancel, or inventory ledger writes on that lifecycle, or when a race, partial failure, or business-doc drift is suspected there. Proves stock non-negativity, no double issue, ledger agreement, production-before-delivery, delivered-below-produced, and clean cancel semantics under concurrent operations."
---

# Order ↔ Production ↔ Delivery invariants

Formal model of the `Đơn hàng` → `Lệnh sản xuất` → `Phiếu giao` lifecycle, built from the
actual discrete steps of the production code. The model is the gate: a lifecycle change
lands only when TLC explores the whole state space with every invariant green.

## Scope and source of truth

Business rules come only from `docs/business/flow.md` (§2 orders, §3 work orders,
§4 delivery), `docs/business/supply.md` (§2 ledger), and the feature map
(`production.md`, `sales.md`, `inventory.md`). The model mirrors the service layer:

| Operation                                               | Code                                       |
| ------------------------------------------------------- | ------------------------------------------ |
| `approveWorkOrder`                                      | `src/modules/production/service/orders.ts` |
| `addStageOutput`, `correctStageOutput`, `completeStage` | `src/modules/production/service/stages.ts` |
| `closeWorkOrder`, `cancelWorkOrder`                     | `orders.ts` + `service/close.ts`           |
| `createAndConfirmDelivery`, `confirmDelivery`           | `src/modules/sales/service/deliveries.ts`  |
| `cancelConfirmed`                                       | `src/modules/sales/service/cancel.ts`      |
| ledger writes                                           | `src/modules/supply/service/stock.ts`      |

Out of scope by design: the silk-screen returned-good path and the
stock/purchase delivery sources (only the workshop production source is
modelled). Payment, settlement (`settled_qty` stays ordered while a work
order is open), and Gate-2 math stay pure functions with unit tests; the
model assumes paid-up and covers the payment-mode delivery gate through
`pMode` (`credit` delivers partial output while running, `prepaid` holds
every delivery until the work order is `done`). Stage corrections racing
close stay operator-serialized in the UI; a downward `correct_step_report`
below the delivered quantity is allowed by `flow.md` §3.4 and needs no
invariant here.

## Invariants (each maps to a business rule)

- `I_StockNonNeg` — balance never below zero (`supply.md` §2).
- `I_NoDoubleIssue` — one approval issues its BOM exactly once.
- `I_LedgerAgree` — `sales_line_ledger.produced` = terminal stage total =
  finished-goods postings minus deliveries.
- `I_ProdBeforeDeliv` — a delivery posts only with its work order `done`.
- `I_DelivLteProd` — delivered never passes produced.
- `I_CancelCleanOrder` — a cancelled order carries no live child and no later delivery.
- `I_CancelCleanWO` — a cancelled work order stays cancelled.
- `I_ReturnsBounded` — returned material never passes issued material.

## Run it

```bash
bash scripts/run-tlc.sh v2-fixed        # full conjunction, hardened design
bash scripts/run-tlc.sh v1-current      # original design: every invariant violated
bash scripts/run-tlc.sh v1-<Invariant>  # one counterexample class, current code
bash scripts/run-tlc.sh v2-<Invariant>  # same class re-verified on the fix
```

`FIXED = FALSE` selects the current discrete steps (split batches, unconditional
claims, read-then-write checks); `FIXED = TRUE` selects the hardened design (one
atomic batch per operation, claims and guards re-evaluated inside the batch,
atomic increments, no-negative-stock enforcement). `pMode` branches both designs:
`credit` delivers partial output while the work order runs, `prepaid` holds every
delivery until the work order is `done`. TLC must report
`Model checking completed. No error has been found.` with `0 states left on queue`
and zero warnings.

## Proof layout

- `model/OrderProductionDelivery.tla` — the spec, both designs behind `FIXED`,
  both payment modes behind `pMode`.
- `model/v1-*.cfg` — current design: 8/8 invariants violated (counterexamples).
- `model/v2-*.cfg` — hardened design: green.
- `proof/v1/`, `proof/v2/` — TLC transcripts. Reference run (2026-12-09):
  v2-fixed explores 129,591 states (2 initial states, one per `pMode`) to
  depth 16 with no error and zero warnings.

## Synced revisions

Verification ran against `1dbd51e`; `deliveries.ts` was hardened after
that (`4165d80`: credit per-line accessories unified across board, draft,
and confirm, cancelled-photo message, replace-vs-cancel race test) with the
TLA model untouched, and the unit suites re-verified green. Every other
covered file below is at `1dbd51e`; re-run this skill after touching any of
them.

| File                                               | Commit    |
| :------------------------------------------------- | :-------- |
| `model/OrderProductionDelivery.tla`                | `1dbd51e` |
| `model/v1-*.cfg`, `model/v2-*.cfg`                 | `1dbd51e` |
| `src/modules/sales/model/order.ts`                 | `1dbd51e` |
| `src/modules/sales/model/delivery.ts`              | `1dbd51e` |
| `src/modules/sales/service/deliveries.ts`          | `4165d80` |
| `src/modules/sales/service/order-view.ts`          | `1dbd51e` |
| `src/modules/sales/service/cancel.ts`              | `1dbd51e` |
| `src/modules/production/service/orders.ts`         | `1dbd51e` |
| `src/modules/production/service/stages.ts`         | `1dbd51e` |
| `src/modules/production/service/close.ts`          | `1dbd51e` |
| `src/modules/supply/service/stock.ts`              | `1dbd51e` |
| `docs/business/flow.md`, `docs/business/supply.md` | `1dbd51e` |

## Reading a result with /statechart

Paste a transcript (`proof/v2/tlc-v2-<Invariant>.txt` for a green run, or a
`proof/v1/` counterexample) into `/statechart` to render the lifecycle as a
state diagram: each TLC state becomes a node (`wo`, `stageOut`, `ledger`,
`delivered`, `pMode`), each action a labelled edge. A green run shows every
path ending in `done` program counters with all invariants intact; a red run
highlights the violating edge and the invariant it breaks — match that edge
to the discrete batch in the table above, then reproduce it with a
concurrency test beside the touched service before fixing.

## Changing the lifecycle

1. Encode the new discrete steps in the spec first, keeping each `await`ed batch
   its own action.
2. Run the `v2-*` configs. A red invariant means the change reopens a race:
   reproduce it with a concurrency test beside the touched service
   (`*.test.ts`, `freshDatabase`, `Promise.all` over the real handlers), then fix
   in production code (single batch, conditional claim, or trigger — never a new
   comment; `check-comments.mjs` only allows JSDoc on exports).
3. Save the new TLC transcripts under `proof/v2/` and cite the state counts.
