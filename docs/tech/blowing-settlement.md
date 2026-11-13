# Blowing machine close and payout

Status: the close and the payout are implemented (`POST` and `GET /api/money/blowing/close`, `POST /api/money/blowing/payouts`, the `blowing_month_close` row, and the month lock). One route writes both the profit payout and the loss contribution, and the voucher kind follows the sign of the owner's remaining share. The code today also has `cash_voucher.settlement_month`, `blowingBoard`, and the refusal on a voucher whose `settlementMonth` is set. The business rules are in [money.md §6](../business/money.md); this file owns the contract.

## 1. What the close stores

| Table | Columns |
| :--- | :--- |
| `blowing_month_close` | `month` text primary key `YYYY-MM`, `revenue` integer, `cost` integer, `result` integer, `vp_share` integer, `tn_share` integer, `closed_by` text, `closed_at` integer |

`result = revenue - cost`, `vp_share = sign(result) × ceil(|result| / 2)`, `tn_share = result - vp_share`. Vạn Phát takes the odd đồng in both directions, so an odd loss stores the larger negative share for Vạn Phát (scenario 4). Both shares are signed, so a loss stores negative shares. `revenue` and `cost` are non-negative integers; a value outside that range refuses `invalid_close_amount`.

A `blowing_machine` document belongs to the ICT month (`Asia/Ho_Chi_Minh`) of its `created_at`, and the month lock reads that month.

The close writes one row and no `change_log` row; `closed_by` and `closed_at` are the audit trail. A document dated in the month is created, posted, edited, cancelled, or unlinked only while no close row exists for that month.

The close does not create a voucher. Payouts and contributions are separate `cash_voucher` rows with `unit = 'blowing_machine'`, `settlement_month = month`, and `category = 'other'`:

| Event | Kind | Partner | Note |
| :--- | :--- | :--- | :--- |
| Profit payout, Vạn Phát | `pay` | none | `Rút lãi tháng YYYY-MM` |
| Profit payout, Tuệ Nhi | `pay` | Tuệ Nhi | `Rút lãi tháng YYYY-MM` |
| Loss contribution, Vạn Phát | `receive` | none | `Nộp bù lỗ tháng YYYY-MM` |
| Loss contribution, Tuệ Nhi | `receive` | Tuệ Nhi | `Nộp bù lỗ tháng YYYY-MM` |

The amount still due to an owner is `share - payouts + contributions`. A profit share is positive and is paid down. A loss share is negative and is contributed up.

## 2. Routes

| Method | Path | Permission | Request / response |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/money/blowing/close` | `record_payment_voucher` | `{ month, revenue, cost }` → `{ close }`, `201` |
| `GET` | `/api/money/blowing/close?month=` | `record_payment_voucher` | `{ close }` or `404` |
| `POST` | `/api/money/blowing/payouts` | `record_payment_voucher` | `{ month, owner, amount, account, partnerId? }` → `{ voucher }`, `201` |

All three routes are live. `owner` is `van_phat` or `tue_nhi`.

`partnerId` is required for `tue_nhi` and must resolve to a partner row, so the printed voucher carries her legal name. `van_phat` carries no partner. The partner field is what tells the two owners apart when a month's payouts and contributions are added up.

The close writes one row; a payout writes one voucher and nothing else, so each request is a single statement and a failure writes nothing.

## 3. Refusals

| HTTP | Error | When |
| :--- | :--- | :--- |
| `400` | `invalid_month` | `month` is not `YYYY-MM` on either route, or not earlier than the current ICT month on the close |
| `400` | `already_settled` | A close row already exists for the month |
| `400` | `month_not_closed` | A payout names a month with no close row |
| `400` | `draft_voucher_exists` | A `draft` `blowing_machine` voucher exists in the month |
| `400` | `invalid_close_amount` | `revenue` or `cost` is not a non-negative integer |
| `400` | `payout_exceeds_share` | The owner's remaining share is smaller than the amount |
| `400` | `invalid_owner` | `owner` is not `van_phat` or `tue_nhi` |
| `400` | `settled_month_locked` | Creating, posting, editing, cancelling, or unlinking a `blowing_machine` document dated in a closed month |
| `400` | `invalid_account` | The account is not `cash`, `sacom`, `acb`, or `vietcom` |
| `403` | `no_permission` | The role is not `director` or `accountant` |

`settled_month_locked` already exists in `MONEY_ERROR_CODES`. The close and payout codes are live, with labels in `src/modules/money/views/labels.ts` and rows in [glossary §25](../business/glossary.md). `month_not_closed` answers the close read with `404` and the payout with `400`.

## 4. Test scenarios

Close:

1. Profit `90.000.000` stores `result = 90.000.000`, `vp_share = 45.000.000`, `tn_share = 45.000.000`, creates no voucher, and leaves the fund unchanged.
2. Profit `90.000.001` gives `vp_share = 45.000.001`, `tn_share = 45.000.000`.
3. Loss `80.000.000` stores `result = -80.000.000`, `vp_share = -40.000.000`, `tn_share = -40.000.000`.
4. Loss `80.000.001` gives `vp_share = -40.000.001`, `tn_share = -40.000.000`.
5. Result `0` still writes the close row and locks the month.
6. A second close refuses `already_settled`.
7. The current month refuses `invalid_month`.
8. A draft `blowing_machine` voucher in the month refuses `draft_voucher_exists`.
9. After close, create, post, edit, cancel, and unlink in that month refuse `settled_month_locked`.

The nine close scenarios run in `src/modules/money/service/blowing-close.test.ts`.

Payout and contribution:

10. Profit `90.000.000`, payout `5.000.000` split `2.500.000` each: two `PC` rows, fund drops `5.000.000`, due drops to `42.500.000` each, result stays `90.000.000`.
11. Loss `80.000.000`, contribution `40.000.000` per side: two `PT` rows, the `Vạn Phát` one internal and the `Tuệ Nhi` one real, the fund moves from `-80.000.000` to `0`, and the result stays `-80.000.000`.
12. A payout above the remaining share refuses `payout_exceeds_share`.
13. Several partial payouts accumulate; the last one may equal the remainder.
14. A payout in a month with no close refuses `month_not_closed`.
15. Sales and workshop_manager refuse with `403`.

The six payout scenarios run in `src/modules/money/service/blowing-payouts.test.ts`.

## 5. Bridge

Until the purchase and sales documents between Vạn Phát, Máy thổi, and Tuệ Nhi exist, `POST /api/money/blowing/close` takes `revenue` and `cost` as accountant-entered numbers. When those documents land, the route derives both from them and ignores the body fields. This is the only planned manual input in the flow.
