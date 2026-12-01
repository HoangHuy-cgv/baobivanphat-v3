# Sales orders (Đơn hàng)

The commercial hub: a draft reads Chờ cọc while a prepaid deposit is outstanding and Nháp otherwise, and confirming moves it to sale once the checks pass. Proving spec: `tests/e2e/sales.spec.ts`.

## Sub-features

- `sales-draft` draft an order from catalog items within one group, print type, and customer ownership ([flow.md §2](../../../docs/business/flow.md)).
- `sales-confirm` confirm to sale after the commercial checks and Gate 1 ([flow.md §2.2](../../../docs/business/flow.md)).
- `sales-cylinder-gate` hold a rotogravure order until its cylinder money posts ([flow.md §2.2](../../../docs/business/flow.md)).
- `sales-tool-charge` charge a post-sale cylinder cost approved by a second person on an open order ([money.md §3.1](../../../docs/business/money.md)).

## How to get to it (user POV)

- Sign in as director, sales, or accountant; open the Đơn hàng sidebar entry; the list of drafts and sales appears.

## Driving it with control-v3

- Open the hub authorized: `node scripts/control-v3.mjs open /sales --phone 0901000003 --expect-screen "Đơn hàng" --expect-no-text "Không có quyền"` — exits `0`, lands on Đơn hàng through the sidebar with a dev session (measured 2026-12-01).
- Capture state evidence: `node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --expect-screen "Đơn hàng" --expect-no-text "Không có quyền" --out .audit/evidence/sales` — exits `0`, writes a PNG plus an ARIA JSON tree (measured 2026-12-01).
- Check for page errors: `node scripts/control-v3.mjs console /sales --phone 0901000003 --expect-screen "Đơn hàng" --out .audit/evidence/sales` — exits `0` with no console errors and no page errors (measured 2026-12-01).
- Check for failed requests: `node scripts/control-v3.mjs network-log /sales --phone 0901000003 --out .audit/evidence/sales` — exits `0` with no failed requests (measured 2026-12-01).
- Drive a postpaid order from blank form to confirmed sale: `node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --expect-screen "Đơn hàng" --expect-no-text "Không có quyền" --click sales-create-open --select sales-customer-select=d56ac6a0-972d-48b3-a114-cb6425243fd5 --click sales-group-tui_ngcs --fill sales-brand-input=Formdrive --select sales-product-picker=e24bf782-d2f3-4129-a2b2-27c1f1e48b1e --fill sales-add-qty=1000 --click sales-add-line --fill sales-design-input=design/tui-ngcs-a.png --press Enter --click sales-collect-toggle --click sales-collect-toggle --press Tab --press Tab --press Tab --press Tab --press Tab --press Tab --press Enter --expect-text "Đã chốt" --before --out .audit/evidence/sales` — exits `0`; the before frame shows the order list, the after frame shows the new order with the Đã chốt pill (measured 2026-12-01). Precondition (fixture, not proof): one postpaid customer and one priced catalog product seeded first; reseed and re-read their IDs before replaying. Enter submits the create form; the two toggle clicks anchor focus on + Thu tiền, six Tabs reach Chốt đơn, Enter confirms.

## Gotchas

- A refusal keeps the same sidebar and adds a Không có quyền alert, so `--expect-heading` alone will not catch it.
- The workshop manager cannot create, edit, confirm, or cancel an order.
- A short run bills short and an overrun bills the overrun; the produced quantity, not the ordered one, drives the collectible amount.
