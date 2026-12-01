# Production (Sản xuất)

The floor board: work orders per sales line or for stock, material issue on approve, stage reporting per step, and close with unused material returned. Proving spec: `tests/e2e/production-board.spec.ts`.

## Sub-features

- `wo-sales` open a sales work order from a confirmed line with a chosen run size ([flow.md §3](../../../docs/business/flow.md)).
- `wo-stock` rebuild inventory with a stock work order carrying no customer order ([flow.md §3.1](../../../docs/business/flow.md)).
- `wo-issue` issue on approve and move the order forward only when stock covers every line ([flow.md §3.2](../../../docs/business/flow.md)).
- `wo-board` report per stage with completion ticks, pause, and rework as a new order ([flow.md §3.3](../../../docs/business/flow.md)).

## How to get to it (user POV)

- Sign in as director, workshop manager, or accountant; open the Sản xuất sidebar entry; the three stage columns appear.

## Driving it with control-v3

- Open the hub authorized: `node scripts/control-v3.mjs open /production --phone 0901000003 --expect-screen "Sản xuất" --expect-no-text "Không có quyền"` — exits `0`, lands on Sản xuất through the main heading with a dev session (measured 2026-12-01).
- Open the create drawer: `node scripts/control-v3.mjs snapshot /production --phone 0901000003 --expect-screen "Sản xuất" --expect-no-text "Không có quyền" --click production-create-open --before --out .audit/evidence/production` — exits `0`; the before frame shows the three stage columns, the after frame shows the Tạo lệnh drawer (measured 2026-12-01).

## Gotchas

- Drafts, done orders, and cancelled orders have no card; there is no done column.
- An accessory report on a prepaid or postpaid order waits for its receivable to clear; stock runs never wait.
- Pause drops every card to Tạm dừng; closing runs once every step reported.
