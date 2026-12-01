# Money (Tài chính)

The cash hub: ledger, receivables, payables, and accounts on one screen, with vouchers that need a second pair of eyes. Proving spec: `tests/e2e/money.spec.ts`.

## Sub-features

- `cash-ledger` read the cash ledger with KPI cards and one vouchering action ([money.md §1](../../../docs/business/money.md)).
- `cash-receivable` expand receivables per open debt with days owed, oldest first ([money.md §1](../../../docs/business/money.md)).
- `cash-blowing` track blowing-machine revenue, cost, monthly result, and fund on its own screen ([money.md §6](../../../docs/business/money.md)).

## How to get to it (user POV)

- Sign in as accountant or director; open the Tài chính sidebar entry; the ledger opens with its cards.

## Driving it with control-v3

- Open the hub authorized: `node scripts/control-v3.mjs open /money --phone 0901000003 --expect-screen "Tài chính" --expect-no-text "Không có quyền"` — exits `0`, lands on Tài chính through the sidebar with a dev session (measured 2026-12-01).
- Open the vouchering drawer: `node scripts/control-v3.mjs snapshot /money --phone 0901000003 --expect-screen "Tài chính" --expect-no-text "Không có quyền" --click money-open-compose --before --out /srv/dev/artifacts/feature-map-fixes-2026-12-01` — exits `0`; the before frame shows the ledger, the after frame shows the Lập phiếu drawer (measured 2026-12-01).

## Gotchas

- Sales and warehouse roles are refused both money screens.
- A settled month refuses new mutations; only an approved charge adds to the collectible total.
