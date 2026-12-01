# Inventory (Kho)

The stock hub: one signed movement per item and warehouse, manual counts that stay visible, and delivery notes that leave the factory against the order. Proving spec: `tests/e2e/inventory.spec.ts`.

## Sub-features

- `stock-ledger` track one signed movement per item and warehouse with a visible balance ([supply.md §2](../../../docs/business/supply.md)).
- `stock-count` count manually with the observed quantity and the signed difference kept on record ([supply.md §2](../../../docs/business/supply.md)).
- `stock-delivery` deliver per order with readiness guards and the signed slip on file ([flow.md §4](../../../docs/business/flow.md)).

## How to get to it (user POV)

- Sign in as accountant or director; open the Kho sidebar entry; the stock cards appear, with delivery one switch away.

## Driving it with control-v3

- Open the hub authorized: `node scripts/control-v3.mjs open /inventory --phone 0901000003 --expect-screen "Kho" --expect-no-text "Không có quyền"` — exits `0`, lands on Kho through the sidebar with a dev session (measured 2026-12-01).
- Switch to the delivery notes tab: `node scripts/control-v3.mjs snapshot "/inventory?view=delivery" --phone 0901000003 --expect-screen "Kho" --expect-no-text "Không có quyền" --click delivery-tab-notes --before --out .audit/evidence/inventory` — exits `0`; the before frame shows the Chờ giao candidate queue, the after frame shows the Phiếu giao notes tab (measured 2026-12-01).

## Gotchas

- A zero balance stays visible and sorts below the stocked lines.
- A prepaid or postpaid order waits for payment and an open silk job blocks; credit bypasses the accessory block.
- A zero-difference count is refused; an item that left the active list keeps its history read-only.
