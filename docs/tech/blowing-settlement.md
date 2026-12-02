# Blowing machine close and payout

Status: implemented. Daily film output, film sales, four expense voucher actions, the derived close, the month lock, payouts, and contributions are live. The business rules are in [money.md §6](../business/money.md). This file owns the contract.

## 1. Source documents and close row

| Table | Owner | Purpose |
| :--- | :--- | :--- |
| `blowing_output` | `inventory` | One accountant-entered daily film output record in kilograms |
| `blowing_film_sale` | `cash` | One posted film sale: Vạn Phát stock-in, or a resell to a catalog partner attributed to Vạn Phát or Tuệ Nhi, with stored 8% VAT |
| `cash_voucher` | `cash` | Money receipts, payments, expenses, payouts, and contributions |
| `blowing_month_close` | `cash` | One locked monthly result and the two owner shares |

`blowing_month_close` stores `month`, `revenue`, `cost`, `result`, `vp_share`, `tn_share`, `closed_by`, and `closed_at`.

`result = revenue - cost`. `vp_share = sign(result) × ceil(|result| / 2)`. `tn_share = result - vp_share`. Both shares are signed. Revenue and cost are non-negative because the close sums positive source amounts.

A document belongs to the ICT month (`Asia/Ho_Chi_Minh`) of its `created_at`. New documents use their creation instant. Existing documents keep their original month when edited, posted, cancelled, or unlinked.

The close writes one row and no `change_log` row. `closed_by` and `closed_at` are its audit trail. It creates no voucher and changes no fund.

## 2. Routes

| Method | Path | Permission | Request / response |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/inventory/blowing-output` | `record_stock_adjustment` | `{ materialId, quantity, note? }` → `{ output }`, `201` |
| `GET` | `/api/inventory/blowing-output` | `inventory` screen | `{ outputs }`, `200` |
| `POST` | `/api/money/blowing/sales` | `record_payment_voucher` | `{ seller (=buyer alias), customerId (=partnerId alias, null = Vạn Phát nội bộ), materialId, quantity, unitPrice, note? }` → `{ sale }`, `201` |
| `GET` | `/api/money/blowing/sales` | `record_payment_voucher` | `{ sales }`, `200` |
| `PATCH` | `/api/money/blowing/sales/:id` | `record_payment_voucher` | Sale fields plus `reason` → `{ sale }`, `200` |
| `POST` | `/api/money/blowing/sales/:id/cancel` | `record_payment_voucher` | `{ reason }` → `{ sale }`, `200` |
| `POST` | `/api/money/blowing/close` | `record_payment_voucher` | `{ month }` → `{ close }`, `201` |
| `GET` | `/api/money/blowing/close?month=` | `record_payment_voucher` | `{ close }` or `404` |
| `POST` | `/api/money/blowing/payouts` | `record_payment_voucher` | `{ month, owner, amount, account, partnerId? }` → `{ voucher }`, `201` |

Screens: `/blowing` is the cash surface (Sổ quỹ: fund, receivables, payables, result); `/blowing-documents` is the document surface (Chứng từ: outputs, sales, purchases with kind tabs and a seller filter). Nav groups both under Máy thổi. Voucher compose on either screen pre-locks `unit = blowing_machine`.

The close ignores body `revenue` and `cost`. Only `month` selects the close.

A film sale posts on create. `seller = 'van_phat'` takes an optional customer (absent = `Vạn Phát (nội bộ)` stock-in, present = a Vạn Phát resell); `seller = 'tue_nhi'` requires an active partner for a Tuệ Nhi resell. The accountant enters the price per kilogram. The server stores `subtotal`, `vat_rate = 8`, `vat_amount`, and `total`. Old `buyer`/`partnerId` names are accepted as aliases. A posted sale supports reasoned edit and cancel. Only the partner-less Vạn Phát sale writes a `film_purchase` copy and a `van_phat` receipt; resells move no stock. A `film_sale_receipt` `PT` allocates to posted sales of the same customer (`reference_type = 'film_sale'`); over-allocation is refused with `allocation_exceeds_payable`.

Two-tier routing is derived, not posted: tier 1 (`blowingInternalDebts` on `GET /api/money/board?month=YYYY-MM`, omitted month means the current ICT month) groups posted sale totals per seller for that month only, matching the month slice of the documents table (what Vạn Phát / Tuệ Nhi owes Máy thổi, memo only); tier 2 (`blowingReceivables`) is the credit-mode customer receivable on the sale channel. Neither tier creates a voucher, a purchase order, or a close/fund movement. Tier 2 stays all-time per partner; only tier 1 follows the selected month.

`GET /api/money/board` also returns `blowingReceivables` (credit-mode partner sales minus posted receipt allocations, grouped by partner and channel) and `blowingPayables` (supplier documents with `unit = 'blowing_machine'`, same netting as `payables`).

Each output command writes one `blowing_output` row and one `stock_ledger_entry` with `move = 'production_in'`, `warehouse = 'blowing_machine'`, `unit = 'kg'`, and `reference_type = 'blowing_output'` in one batch. It writes no `van_phat` row.

The four expense actions each submit one ordinary payment voucher. Plastic uses `raw_material_purchase`. Electricity and water use `operations`. Salary uses `salary` and requires an employee.

## 3. Derivation, fund, and settlement

Revenue is the sum of posted film sale subtotals before VAT in the selected ICT month.

Cost is the sum of posted `blowing_machine` payment vouchers in the selected ICT month where `settlement_month IS NULL`. This includes plastic, electricity, water, salary, and other operating costs. Draft and cancelled vouchers do not count.

The fund is the running balance of every posted blowing receipt minus every posted blowing payment, including payouts and contributions. Cash receipts do not become monthly revenue.

Payouts and contributions are separate `cash_voucher` rows with `unit = 'blowing_machine'`, `settlement_month = month`, and `category = 'other'`.

| Event | Kind | Partner | Note |
| :--- | :--- | :--- | :--- |
| Profit payout, Vạn Phát | `pay` | none | `Rút lãi tháng YYYY-MM` |
| Profit payout, Tuệ Nhi | `pay` | Tuệ Nhi | `Rút lãi tháng YYYY-MM` |
| Loss contribution, Vạn Phát | `receive` | none | `Nộp bù lỗ tháng YYYY-MM` |
| Loss contribution, Tuệ Nhi | `receive` | Tuệ Nhi | `Nộp bù lỗ tháng YYYY-MM` |

The amount still due to an owner is `share - payouts + contributions`. A positive profit share is paid down. A negative loss share is contributed up. A settlement event never changes the closed result.

## 4. Month lock

`assertBlowingMonthOpen` lives in `cash` and reads the close row for the document's ICT month. Every real blowing mutation calls it.

The lock covers voucher create, draft edit, approve, cancel, allocate, and unlink. It covers transfer and refund create or cancel. It covers output create, film sale create, edit, and cancel. It covers blowing stock adjustments. It covers blowing purchase create, edit, short close, cancel, invoice flag, receipt create, receipt post, return create, and draft receipt cancel.

Payouts and contributions keep their settlement path and remain allowed after close. Ordinary voucher actions still refuse settlement rows.

## 5. Refusals

| HTTP | Error | When |
| :--- | :--- | :--- |
| `400` | `invalid_month` | `month` is not `YYYY-MM` on either close route, or not earlier than the current ICT month on close |
| `400` | `already_settled` | A close row already exists for the month |
| `400` | `month_not_closed` | A payout names a month with no close row |
| `400` | `draft_voucher_exists` | A `draft` or `unapproved` `blowing_machine` voucher exists in the month |
| `400` | `invalid_blowing_output` | Output material, unit, or quantity is invalid |
| `400` | `invalid_film_sale` | Film sale buyer, material, quantity, price, or subtotal is invalid |
| `400` | `invalid_partner` | A film sale names no active partner, or a `film_sale_receipt` names a different partner than its sale |
| `400` | `missing_reason` | A posted film sale edit or cancel has no reason |
| `404` | `film_sale_not_found` | Film sale ID does not exist |
| `400` | `invalid_film_sale_state` | Editing or cancelling a film sale outside `posted` |
| `400` | `settled_month_locked` | Creating, posting, editing, cancelling, allocating, or unlinking a blowing document dated in a closed month |
| `400` | `payout_exceeds_share` | The owner's remaining share is smaller than the amount |
| `400` | `invalid_owner` | `owner` is not `van_phat` or `tue_nhi` |
| `400` | `invalid_account` | The account is not `cash`, `sacom`, `acb`, or `vietcom` |
| `403` | `no_permission` | The role is not `director` or `accountant` |

`month_not_closed` answers the close read with `404` and the payout with `400`.

## 6. Proof

`src/modules/money/service/blowing-close.test.ts` pins close derivation, body-field removal, expense totals, and the existing month-lock scenarios. `src/modules/money/service/blowing-payouts.test.ts` keeps the payout and contribution scenarios. Output, sale, purchase-lock, and inventory-lock tests live beside their services.

`tests/e2e/blowing-month-close.spec.ts` drives the accountant workflow and reads back the stored close beside its source rows. `src/modules/money/service/blowing-close-proof.test.ts` prints one deterministic close row beside two film sales and four expense vouchers during `pnpm check`.
