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
- Count, reload, and re-read the stored balance (director role): precondition (setup, not proof) — create the material and seed `100` via `POST /api/inventory/adjust` (a fixed name such as `Mang Reread Co Dinh` survives reseeds; catalog rows persist while adjustments are wiped). Then `node scripts/control-v3.mjs snapshot /inventory --phone 0901000003 --expect-screen "Kho" --click inventory-row-<itemId> --click inventory-adjust-open --fill inventory-adjust-input=95 --fill inventory-adjust-note="Reread count" --click inventory-adjust-save --expect-text "Đã ghi kiểm kê" --expect-text "-5" --before --out .audit/evidence/inventory` — exits `0`; the after frame shows the `Đã ghi kiểm kê` strip and the `-5` movement row (measured 2026-12-02). Then `node scripts/control-v3.mjs open /inventory --phone 0901000003 --expect-screen "Kho" --expect-text "<name>" --expect-text "95"` — exits `0` on a fresh load, so the row re-reads the stored balance from storage, not drawer state (measured 2026-12-02). Then `snapshot /inventory --click inventory-row-<itemId> --expect-text "<name>" --expect-text "-5" --expect-text "95"` — exits `0`; the card re-reads the persisted `-5` movement and the `95` balance (measured 2026-12-02). Re-read the numbers from storage too: `GET /api/inventory/stock-balance` carries `closingQuantity: 95` and `GET /api/inventory/stock-card/<itemId>?warehouse=van_phat` carries the `quantity: -5` row. Use `control-v3 session` for the dev cookie and delete the session files after.

## Gotchas

- A zero balance stays visible and sorts below the stocked lines.
- A prepaid or postpaid order waits for payment and an open silk job blocks; credit bypasses the accessory block.
- A zero-difference count is refused; an item that left the active list keeps its history read-only.
