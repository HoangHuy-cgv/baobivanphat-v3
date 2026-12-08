# Production (Sản xuất)

The floor board: one card per work order across four columns (`Lệnh sản xuất` drafts plus `Ghép màng`, `Cắt túi`, `Phụ kiện`), claim to go active, day-end output through the Báo SL modal, pause with reason, and close with unused material returned. Proving spec: `tests/e2e/production-board.spec.ts`.

## Sub-features

- `wo-sales` open a sales work order from a confirmed line with a chosen run size and an editable suggested laminate target ([flow.md §3](../../../docs/business/flow.md)).
- `wo-stock` rebuild inventory with a stock work order carrying no customer order ([flow.md §3.1](../../../docs/business/flow.md)).
- `wo-issue` issue on Phát and move the order forward only when stock covers every line ([flow.md §3.2](../../../docs/business/flow.md)).
- `wo-board` one card per order at its current stage, claimed active or waiting, with pause, completion ticks, and rework as a new order ([flow.md §3.3](../../../docs/business/flow.md)).
- `wo-concurrent-edit` when two people save the same work order draft, the newer save stays and the older screen shows a Vietnamese reload notice instead of overwriting it.

## How to get to it (user POV)

- Sign in as director, workshop manager, or accountant; open the Sản xuất sidebar entry; the four board columns appear with the filter tabs (Tất cả, Ưu tiên, Tạm dừng, Chờ tất toán, Bù kho), the search box, and Tạo lệnh.
- Open `/production` directly; the same board loads.

## Driving it with control-v3

Preconditions:

- The app is served at `http://localhost:5173` and `control-v3 doctor` exits `0` with `usable` true.
- Drive as director (`0901000003`) for create and board journeys.

- Open the hub authorized: `node scripts/control-v3.mjs open /production --phone 0901000003 --expect-screen "Sản xuất" --expect-text "Tất cả" --expect-no-text "Không có quyền"` — exits `0`, lands on the board through its filter tabs with a dev session (measured 2026-12-04).
- Open the create drawer: `node scripts/control-v3.mjs snapshot /production --phone 0901000003 --expect-screen "Sản xuất" --expect-text "Tất cả" --expect-no-text "Không có quyền" --click production-create-open --before --out .audit/evidence/production` — exits `0`; the before frame shows the four columns, the after frame shows the Tạo lệnh drawer (measured 2026-12-04).
- Time the board load on disposable seeded state: `node scripts/control-v3.mjs measure --interactions production-board --repetitions 20 --out .audit/evidence/production` — exits `0` when no sample breaches a limit, non-zero on a breach (fail by design); reports p50/p75 in ms against the published INP bars (2 runs 2026-12-04T10:36/10:37Z: p50 643/728, p75 663/743, no board sample past 1000 ms — band poor; numbers inconclusive, the proof is the transcript). Note: the full default `measure` run (both interactions) exits 1 on those days because of one sales-confirm tail sample (max 1076/1061). Re-seed the disposable database before every run; never run it on the imported dev database.
- Reload and re-read a created stock order after Phát: `tests/e2e/production-board.spec.ts` "a stock work order created in the drawer rereads its order and stock after reload" creates a `tui_ngcs` stock order through the drawer with the suggested laminate target, issues it through the card Phát button, and the board shows film dropping 1000→880; after reload it re-reads the cut card plus code from the `Cắt túi` column; then it runs the order to `Xong` through the Báo SL modal and, after a second reload, the board shows product 100 / film 880 with no cards left. The approve tripwire holds: without the issue the numbers do not move, failing the post-issue assertion.
- **Proof.** Capture the board twice: the create-drawer before/after pair plus the issue and completion re-reads on fresh loads under `.audit/evidence/production/` — each paired with its command and exit code.

## Gotchas

- One card per order at its current stage: assert the card inside its column container; there are no doing or waiting rows and no done column.
- A draft order with a laminate step suggests its laminate target from the product cut pitch; the suggestion stays editable through create and draft.
- Claimed means active; the claim timestamp owns the distinction, never the reported output.
- An accessory report on a prepaid or postpaid order waits for its receivable to clear; the accessories card shows Khóa instead of Nhận; stock runs never wait.
- Pause moves the card to the top of its waiting queue; closing runs once every step reported.
- Two people editing the same work order draft race safely: the first save wins, the second save answers with a reload notice and changes nothing.
