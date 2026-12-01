# Money (Tài chính)

The cash hub: ledger, receivables, payables, and accounts on one screen, with vouchers that need a second pair of eyes. Proving spec: `tests/e2e/money.spec.ts`.

## Sub-features

- Cash ledger with KPI cards and one vouchering action ([money.md §1](../../../docs/business/money.md)).
- Receivables expanded per open debt with days owed, oldest first ([money.md §1](../../../docs/business/money.md)).
- Blowing-machine revenue, cost, monthly result, and fund on its own screen ([money.md §6](../../../docs/business/money.md)).

## How to get to it (user POV)

- Sign in as accountant or director; open the Tài chính sidebar entry; the ledger opens with its cards.

## Driving it with control-v3

- Open the hub authorized: `node scripts/control-v3.mjs open /money --phone 0901000003 --expect-screen "Tài chính" --expect-no-text "Không có quyền"` — exits `0`, lands on Tài chính through the sidebar with a dev session (measured 2026-12-01).

## Gotchas

- Sales and warehouse roles are refused both money screens.
- A settled month refuses new mutations; only an approved charge adds to the collectible total.
