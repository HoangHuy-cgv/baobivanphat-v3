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

## Changing the lifecycle

1. Encode the new discrete steps in the spec first, keeping each `await`ed batch
   its own action.
2. Run the `v2-*` configs. A red invariant means the change reopens a race:
   reproduce it with a concurrency test beside the touched service
   (`*.test.ts`, `freshDatabase`, `Promise.all` over the real handlers), then fix
   in production code (single batch, conditional claim, or trigger — never a new
   comment; `check-comments.mjs` only allows JSDoc on exports).
3. Save the new TLC transcripts under `proof/v2/` and cite the state counts.
