# Money (Tài chính)

The cash hub: ledger, receivables, payables, and accounts on one screen, with vouchers that need a second pair of eyes. Proving specs: `tests/e2e/money.spec.ts`, `tests/e2e/money-opening-balances.spec.ts` (`@Y10` opening balance set plus reload re-read).

## Sub-features

- `cash-ledger` read the cash ledger with KPI cards and one vouchering action ([money.md §1](../../../docs/business/money.md)).
- `cash-receivable` expand receivables per open debt with days owed, oldest first ([money.md §1](../../../docs/business/money.md)).
- `cash-blowing` track blowing-machine revenue, cost, monthly result, and fund on its own screen ([money.md §6](../../../docs/business/money.md)).
- `cash-csv-export` download every currently filtered row of the ledger, receivables, payables, and accounts tables as a UTF-8 BOM `.csv` with RFC 4180 escaping and formula-injection neutralization (the CSV download rules live in [glossary.md §28](../../../docs/business/glossary.md)).
- `cash-invoice-note` click-to-edit invoice number note (`Số hóa đơn`) directly on both the receivables and payables tables (empty = borderless `Nhập hóa đơn`, filled = `✓` + stored number, older rows with an invoice mark but no stored number read `Đã xuất` / `Đã có`), and both CSVs carry the `Số hóa đơn` column ([glossary.md §10](../../../docs/business/glossary.md)). Proved by `tests/e2e/money.spec.ts` (receivable `order-invoice-*` plus payable `payable-invoice-*` click-to-edit with reload re-read).
- `cash-opening-balance` set each account's opening balance on the accounts tab; the account balance reads opening plus the recorded net, and every change is recorded once ([money.md §1.4](../../../docs/business/money.md)). Proved by `tests/e2e/money-opening-balances.spec.ts` (`@Y10` set cash opening balance plus reload re-read).
- `cash-refund-tranches` refund an overpaid order in several tranches: after a posted tranche, the remaining credit shown for the order drops by exactly that tranche, a later tranche up to the remainder succeeds, and anything past it is refused ([money.md §4](../../../docs/business/money.md)). Proved by the cash-voucher invariant tests (sequential tranches to the exact remainder, then `1đ` refused).

## How to get to it (user POV)

- Sign in as accountant or director; open the Tài chính sidebar entry; the ledger opens with its cards.
- Open `/money` directly; the ledger, receivables, payables, and accounts tabs sit one switch apart.

## Driving it with control-v3

Preconditions:

- The app is served at `http://localhost:5173` and `control-v3 doctor` exits `0` with `usable` true.
- Drive as accountant (`0901000002`) for receipt journeys, or director (`0901000003`) for approvals and the hub.

- Open the hub authorized: `node scripts/control-v3.mjs open /money --phone 0901000003 --expect-screen "Tài chính" --expect-no-text "Không có quyền"` — exits `0`, lands on Tài chính through the sidebar with a dev session (measured 2026-12-01).
- Open the vouchering drawer: `node scripts/control-v3.mjs snapshot /money --phone 0901000003 --expect-screen "Tài chính" --expect-no-text "Không có quyền" --click money-open-compose --before --out .audit/evidence/money` — exits `0`; the before frame shows the ledger, the after frame shows the Lập phiếu drawer (measured 2026-12-01).
- Post a receipt through the compose drawer, then re-read the posted voucher (accountant role): precondition (setup, not proof) — director creates the fixed-name customer once through catalog setup (`KH Reread Cố Định`, survives reseeds; reuse it, do not duplicate), and notes the accounts total before. Then `node scripts/control-v3.mjs snapshot /money --phone 0901000002 --expect-screen "Tài chính" --expect-no-text "Không có quyền" --click money-open-compose --select money-receive-partner --option "KH Reread Cố Định" --fill money-receive-amount=2500000 --fill money-receive-note="Journey receipt UI" --click-role button --name "Lập phiếu thu" --expect-text "KH Reread Cố Định" --expect-text "Đã ghi sổ" --before --out .audit/evidence/money` — exits `0`; the before frame shows the ledger, the after frame shows the posted voucher drawer (subject, `+2.500.000 đ`, Đã ghi sổ, note) (measured 2026-12-02, code `PT-2612-004`). Defaults already pressed: receive category Thu khách, Sacombank, Vạn Phát. Then `node scripts/control-v3.mjs open /money --phone 0901000002 --expect-screen "Tài chính" --expect-no-text "Không có quyền" --expect-text "KH Reread Cố Định" --expect-text "2.500.000 đ" --expect-text "Đã ghi sổ"` — exits `0` on a fresh load, so the ledger re-reads the posted subject, amount, and pill on a fresh load, not from drawer state (measured 2026-12-02).
- Open the posted row and read its fields back: `node scripts/control-v3.mjs snapshot /money --phone 0901000002 --expect-screen "Tài chính" --click money-ledger-row --expect-text "KH Reread Cố Định" --expect-text "Đã ghi sổ" --expect-text "Journey receipt UI" --out .audit/evidence/money` — exits `0`; the drawer shows the subject, the note (shown only when it differs from the subject), and the Đã ghi sổ pill (measured 2026-12-02). The ledger row carries subject/amount/account/status with no voucher code column. The accounts tab re-reads the same total: `snapshot /money --click money-tab-accounts --expect-text "2.500.000 đ"` — exits `0` (measured 2026-12-02). Use `control-v3 session` for the dev cookie and delete the session files after; the ledger row carries subject/amount/account/status (no voucher code column).
- Approve an unapproved payment (director role): precondition (setup, not proof) — accountant creates a payment through the compose drawer (amount `250.000 đ`, note fixed for reruns); open the posted payment via `/money?open=<id>` with the posted voucher's id. Then `node scripts/control-v3.mjs snapshot "/money?open=<id>" --phone 0901000003 --expect-screen "Tài chính" --expect-no-text "Không có quyền" --click money-approve-voucher --expect-text "Đã ghi sổ" --before --out .audit/evidence/money` — exits `0`; the before frame shows the open `Chờ duyệt` drawer with the approve button, the after frame shows the same drawer with the Đã ghi sổ pill (measured 2026-12-02, verified with the Đã ghi sổ pill and the account total dropping by the exact amount).
- Check for page errors: `node scripts/control-v3.mjs console /money --phone 0901000002 --expect-screen "Tài chính" --out .audit/evidence/money` — exits `0` with no console errors and no page errors (measured 2026-12-02).
- Check for failed requests: `node scripts/control-v3.mjs network-log /money --phone 0901000002 --out .audit/evidence/money` — exits `0` with no failed requests (measured 2026-12-02).
- Read the export button on the ledger table: `node scripts/control-v3.mjs open /money --phone 0901000003 --expect-screen "Tài chính" --expect-text "Xuất CSV" --expect-no-text "Không có quyền"` — exits `0`; each money surface keeps its Xuất CSV button in the filter toolbar row beside Lập phiếu, and `tests/e2e/toolbar-single-row.spec.ts` (`@CSV2`) holds the cashbook, receivable, payable and accounts rows unwrapped at 1280px (measured 2026-12-06).
- Set an opening balance on the accounts tab (accountant or director): `node scripts/control-v3.mjs snapshot "/money?tab=accounts" --phone 0901000002 --expect-screen "Tài chính" --click money-account-row --fill money-opening-amount-sacom=2000000 --fill money-opening-reason-sacom="Số dư đầu kỳ" --click money-opening-save-sacom --expect-text "2.000.000" --expect-text "Số dư đầu kỳ" --before --out .audit/evidence/money` — exits `0`; the before frame shows the accounts table, the after frame shows the saved opening balance and the updated account total (measured 2026-12-06).
- **Proof.** Capture the receipt journey twice: the compose before/after pair under `.audit/evidence/money/` plus the fresh-load re-reads of the posted subject, the `2.500.000 đ` amount, the Đã ghi sổ pill, and the accounts-tab total — each paired with its command and exit code.

## Gotchas

- Sales and warehouse roles are refused both money screens.
- An unapproved payment moves no total, fund, or payable until a Director posts it; the accountant and the creator see no approve button.
- A settled month refuses new mutations; only an approved charge adds to the collectible total.
- A bare `--click money-open-compose` snapshot may show no drawer because the drawer is still opening. Always follow the open with a drawer action (e.g. `--select money-receive-partner …`) — its 10 s visible-wait outlasts the race.
