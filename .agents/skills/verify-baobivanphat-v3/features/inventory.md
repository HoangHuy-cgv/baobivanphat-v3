# Inventory (Kho)

The stock hub: one signed movement per item and warehouse, manual counts that stay visible, and delivery notes that leave the factory against the order. Proving spec: `tests/e2e/inventory.spec.ts`.

## Sub-features

- `stock-ledger` track one signed movement per item and warehouse with a visible balance ([supply.md §2](../../../docs/business/supply.md)).
- `stock-groups` split the Vạn Phát balance into Màng in (`printed_film`, ledger rows carrying both material and product), Màng NVL (`plain_film`, bulk `film` material with no product), Vật tư (`supplies`: `chemical`, `accessory`, and `packaging` material), and Phế liệu (`scrap`), beside Túi NGCS (`pouch_ngcs`) and Máy thổi (`blowing_machine`); `group=material` stays a valid filter matching all four Vạn Phát sub-groups ([glossary.md §14](../../../docs/business/glossary.md)).
- `stock-count` count manually with the observed quantity and the signed difference kept on record ([supply.md §2](../../../docs/business/supply.md)).
- `scrap-sale` sell scrap kilograms for cash with a paired posted `PT`, re-readable and cancellable as a pair; the list accepts `?warehouse=van_phat|blowing_machine` and never mixes the two warehouses ([supply.md §2](../../../docs/business/supply.md)).
- `stock-delivery` deliver per order with readiness guards and the signed slip on file ([flow.md §4](../../../docs/business/flow.md)).

## How to get to it (user POV)

- Sign in as accountant or director; open the Kho sidebar entry; the stock cards appear, with delivery one switch away.

## Driving it with control-v3

- Open the hub authorized: `node scripts/control-v3.mjs open /inventory --phone 0901000003 --expect-screen "Kho" --expect-no-text "Không có quyền"` — exits `0`, lands on Kho through the sidebar with a dev session (measured 2026-12-01).
- Switch to the delivery notes tab: `node scripts/control-v3.mjs snapshot "/inventory?view=delivery" --phone 0901000003 --expect-screen "Kho" --expect-no-text "Không có quyền" --click delivery-tab-notes --before --out .audit/evidence/inventory` — exits `0`; the before frame shows the Chờ giao candidate queue, the after frame shows the Phiếu giao notes tab (measured 2026-12-01).
- Count, reload, and re-read the stored balance (director role): precondition (setup, not proof) — create the material and record an opening `100` count through the count drawer (a fixed name such as `Mang Reread Co Dinh` survives reseeds; catalog rows persist while adjustments are wiped). Then `node scripts/control-v3.mjs snapshot /inventory --phone 0901000003 --expect-screen "Kho" --click inventory-row-<itemId> --click inventory-adjust-open --fill inventory-adjust-input=95 --fill inventory-adjust-note="Reread count" --click inventory-adjust-save --expect-text "Đã ghi kiểm kê" --expect-text "-5" --before --out .audit/evidence/inventory` — exits `0`; the after frame shows the `Đã ghi kiểm kê` strip and the `-5` movement row (measured 2026-12-02). Then `node scripts/control-v3.mjs open /inventory --phone 0901000003 --expect-screen "Kho" --expect-text "<name>" --expect-text "95"` — exits `0` on a fresh load, so the row re-reads the stored balance from storage, not drawer state (measured 2026-12-02). Then `snapshot /inventory --click inventory-row-<itemId> --expect-text "<name>" --expect-text "-5" --expect-text "95"` — exits `0`; the card re-reads the persisted `-5` movement and the `95` balance (measured 2026-12-02). Re-read the numbers from storage too: the stored balance reads `95` and the stored movement row reads `-5`. Use `control-v3 session` for the dev cookie and delete the session files after.

- Record a scrap sale, then re-read the deducted stock and the paired KK/PT row (accountant role): precondition (setup, not proof) — create a scrap material (`scrap` group, kg) and seed `100` kg through a count (a fixed name such as `Phe Lieu Journey` survives reseeds; catalog rows persist while adjustments are wiped). Then `node scripts/control-v3.mjs snapshot /inventory --phone 0901000002 --expect-screen "Kho" --click inventory-scrap-open --select inventory-scrap-material --option "<scrap name>" --fill inventory-scrap-quantity=30 --fill inventory-scrap-amount=150000 --select inventory-scrap-account --option "sacom" --fill inventory-scrap-note="<note>" --click-role button --name "Bán phế liệu" --expect-text "Đã ghi kiểm kê" --before --out .audit/evidence/inventory` — exits `0`; the after frame shows the posted pair with its KK and PT codes (measured 2026-12-02). Then `node scripts/control-v3.mjs open /inventory --phone 0901000002 --expect-screen "Kho" --expect-text "<name>" --expect-text "70"` — exits `0` on a fresh load, so the row re-reads the deducted balance from storage, not drawer state (measured 2026-12-02). The full UI create → reload → re-read → cancel journey is proved by `tests/e2e/inventory.spec.ts` (`@I5`).
- Cancel a scrap sale and re-read the restored stock and the cancelled pair: `node scripts/control-v3.mjs snapshot /inventory --phone 0901000002 --expect-screen "Kho" --click inventory-scrap-row-<id> --click inventory-scrap-cancel-open --fill inventory-scrap-cancel-reason="<reason>" --click inventory-scrap-cancel-submit --expect-text "Đã hủy" --out .audit/evidence/inventory` — exits `0`; the row re-reads the restored balance and the cancelled KK/PT pair (measured 2026-12-02).

## Gotchas

- A zero balance stays visible and sorts below the stocked lines.
- A prepaid or postpaid order waits for payment and an open silk job blocks; credit bypasses the accessory block.
- A zero-difference count is refused; an item that left the active list keeps its history read-only.
- A scrap sale posts its `PT` at once, so a second cancel and a direct money-side cancel are both refused — only the paired Kho cancel with a reason moves both sides.
