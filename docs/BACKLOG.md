# Open work

One row per item. The middle column is the fact that makes it open, with a number. Delete a row when
its proof lands; do not mark a row done.

| Item | Open because | Proof it closed |
| :--- | :--- | :--- |
| Three customer payment modes | Code allows 2 (`prepaid\|postpaid`) while the rules require 3 (`prepaid\|postpaid\|credit`); the database check on `sales_order.payment_mode` and `partner.customer_payment_mode` rejects `credit` | a credit customer passes Gate 1 but still prepays cylinders, and the refusal on a 4th value holds |
| Deposit auto-advance and the accountant exception | Gate 1 blocks below 50% and always waits for a manual confirm; the rules say any positive balance below 50% holds and the accountant may release it, and reaching 50% advances by itself | a posted receipt crossing 50% moves the order without a click; a release is recorded with the approving employee |
| `Kho & Mua hàng` (`/inventory`) | Placeholder page; 0 of 5 tabs built; no `purchase_order`, `receipt`, `stock_ledger_entry` tables | 5 tabs, PO-first purchase, multi-delivery, early close, stocktake adjustment, E2E + evidence |
| `Sản xuất` (`/production`) | No route and no module; no `work_order`, `job_card`, `print_job` tables | the five-step chain runs end to end, a work order auto-closes on the last stage report |
| Five roles | Code still defines 7 (`warehouse` and `worker` remain) while the rules keep 5 | the role enum, permission matrix, screens and specs all carry five roles |
| Editable cash accounts | Code has a fixed enum of 4 accounts; the rules make the list editable in `Cài đặt` | add a 5th account from the screen and post a voucher against it |
| 90-day photo retention | Docs say 90 days; 0 R2 lifecycle rules exist and no upload path is built | a lifecycle rule and a delivery photo that expires |
| Rule changes are effective-dated | Only the VAT rate is dated; every other rule change still applies to old documents | a dated change leaves documents created earlier untouched |
| Inter-party trade documents | No purchase or sales document exists between Vạn Phát, Máy thổi and Tuệ Nhi, so the [money.md §6](business/money.md) close takes accountant-entered revenue and cost as a bridge | one document per trade direction and the close derives both numbers from them |
| `Xin giá` purge | Expiry exists, but expired and cancelled quotations are never removed | a purge that deletes expired or cancelled Xin giá and never a converted one |
| `/luong` (`Công và lương`) | Title-only page, scheduled last | month card and posted `Lương` list with E2E proof |
