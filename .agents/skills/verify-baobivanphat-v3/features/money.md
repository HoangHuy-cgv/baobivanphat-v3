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
- Open the vouchering drawer: `node scripts/control-v3.mjs snapshot /money --phone 0901000003 --expect-screen "Tài chính" --expect-no-text "Không có quyền" --click money-open-compose --before --out .audit/evidence/money` — exits `0`; the before frame shows the ledger, the after frame shows the Lập phiếu drawer (measured 2026-12-01).
- Post a receipt through the compose drawer, then re-read the stored voucher (accountant role): precondition (setup, not proof) — director creates the fixed-name customer once via `POST /api/catalog/partners` (`KH Reread Cố Định`, survives reseeds; reuse it, do not duplicate), and `GET /api/money/board` notes `accounts.total` before. Then `node scripts/control-v3.mjs snapshot /money --phone 0901000002 --expect-screen "Tài chính" --expect-no-text "Không có quyền" --click money-open-compose --select money-receive-partner --option "KH Reread Cố Định" --fill money-receive-amount=2500000 --fill money-receive-note="Journey receipt UI" --click-role button --name "Lập phiếu thu" --expect-text "KH Reread Cố Định" --expect-text "Đã ghi sổ" --before --out .audit/evidence/money` — exits `0`; the before frame shows the ledger, the after frame shows the posted voucher drawer (subject, `+2.500.000 đ`, Đã ghi sổ, note) (measured 2026-12-02, code `PT-2612-004`). Defaults already pressed: `131 Thu khách`, Sacombank, Vạn Phát. Then `node scripts/control-v3.mjs open /money --phone 0901000002 --expect-screen "Tài chính" --expect-no-text "Không có quyền" --expect-text "KH Reread Cố Định" --expect-text "2.500.000 đ" --expect-text "Đã ghi sổ"` — exits `0` on a fresh load, so the ledger re-reads the stored subject, amount, and posted pill from storage, not from drawer state (measured 2026-12-02).
- Open the stored row and read its fields back: `node scripts/control-v3.mjs snapshot /money --phone 0901000002 --expect-screen "Tài chính" --click money-ledger-row --expect-text "KH Reread Cố Định" --expect-text "Đã ghi sổ" --expect-text "Journey receipt UI" --out .audit/evidence/money` — exits `0`; the drawer shows the subject, the note (shown only when it differs from the subject), and the Đã ghi sổ pill (measured 2026-12-02). The ledger and drawer never render the voucher code — re-read it from storage: `GET /api/money/board` carries `accounts.total` (delta equals the posted amount) plus the voucher `code`, and `GET /api/money/vouchers/<id>` returns its `code` and `state`. The accounts tab re-reads the same total: `snapshot /money --click money-tab-accounts --expect-text "2.500.000 đ"` — exits `0` (measured 2026-12-02). Use `control-v3 session` for the dev cookie and delete the session files after; the ledger row carries subject/amount/account/status (no voucher code column).
- Check for page errors: `node scripts/control-v3.mjs console /money --phone 0901000002 --expect-screen "Tài chính" --out .audit/evidence/money` — exits `0` with no console errors and no page errors (measured 2026-12-02).
- Check for failed requests: `node scripts/control-v3.mjs network-log /money --phone 0901000002 --out .audit/evidence/money` — exits `0` with no failed requests (measured 2026-12-02).

## Gotchas

- Sales and warehouse roles are refused both money screens.
- A settled month refuses new mutations; only an approved charge adds to the collectible total.
- A bare `--click money-open-compose` snapshot shows no drawer: the compose open is client state with no fetch, so control-v3 can snapshot before React commits. Always follow the open with a drawer action (e.g. `--select money-receive-partner …`) — its 10 s visible-wait outlasts the race.
