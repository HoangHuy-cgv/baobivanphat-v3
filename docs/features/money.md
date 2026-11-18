# Tài chính

`Tài chính` is the cash desk for `Giám đốc` and `Kế toán`. It shows what customers still owe, the cash vouchers in and out, and the `Máy thổi` month. `Kinh doanh` and `Thủ kho` are turned away.

## Sub-features

- `money-receivable` opens on `Phải thu`. Four cards switch the tabs. The `Phải thu` card reads `Tổng phải thu`. A partner row expands in place. That tab has no drawer. The time range opens on `Tất cả`.
- `money-receive` lists `Phiếu thu` by `Ngày`, `Đối tác`, `Phân loại`, `Số tiền`, `Tài khoản`, and `Trạng thái`. `?status=draft` on `/money` opens this tab with `Nháp` selected. The card shows the posted total.
- `money-pay` lists `Phiếu chi` by `Ngày`, `Đối tượng / Nội dung`, `Phân loại`, `Số tiền`, `Tài khoản`, and `Trạng thái`.
- `money-blowing` shows `Doanh thu`, `Chi phí`, `Kết quả tháng`, and `Quỹ Máy thổi`, then the posted rows for the chosen month.
- `money-compose` opens `Lập phiếu thu`, `Phiếu chi`, or `Chuyển quỹ`. The categories come from the closed registry in [money.md §1.4](../business/money.md). `Lập phiếu thu` offers all six receive categories, including `NCC hoàn tiền` (`supplier_refund`, TK 331) with a required supplier picker and no allocation.
- `money-refusal` shows the no-permission screen to every role except `Giám đốc` and `Kế toán`, and shows no money tabs.

## How to get to it (user POV)

- Open `Tài chính` (`/money`) from the sidebar. The screen opens on the `Phải thu` card (`money-tab-receivable`), under the time range and the search field.
- Switch `Phiếu thu` (`money-tab-receive`), `Phiếu chi` (`money-tab-pay`), and `Máy thổi` (`money-tab-blowing`).
- On `Phiếu thu` or `Phiếu chi`, filter `Tất cả`, `Nháp`, `Chờ duyệt`, `Đã ghi sổ`, or `Đã hủy`. A link to `/money?status=draft` lands on `Phiếu thu` with `Nháp` pressed. `Chờ duyệt` is the fourth status chip for `unapproved`, whose label is owned by [glossary.md §2.3](../business/glossary.md).
- Choose `Lập phiếu thu` or `Tạo phiếu chi` to open the create drawer. `Loại phiếu` is `Phiếu thu`, `Phiếu chi`, or `Chuyển quỹ`.
- Click a `Phiếu thu`, `Phiếu chi`, or `Máy thổi` row to open its view. `Phải thu` only expands the partner.

## Driving it with Playwright & control-v3

- **Open the four tabs.** Sign in as Director and open `/money`. Confirm the `Phải thu` card, `Tổng phải thu` on that card, the time range, and the four cards. Click each card and read its columns. Run `pnpm test:e2e tests/e2e/money.spec.ts`.
- **Draft deep link and create drawer.** Open `/money?status=draft`. Confirm `Phiếu thu` is selected and `Nháp` is pressed. Click `Lập phiếu thu`, confirm the drawer opens with `Thu khách` and all six receipt choices, switch to `NCC hoàn tiền` (`331`), verify the required supplier picker and clean switch back to `Thu khách`, then submit a `NCC hoàn tiền` voucher and confirm it opens in the voucher drawer and appears on `Phiếu thu`. The same spec's second test drives this.
- **Role gate.** Open `/money` as Sales or Warehouse and confirm the refusal screen with no money tabs. Open it as Accountant and confirm the four tabs. The same spec's third test drives this.
- **Refund target.** `Hoàn khách` lists an overpaid order (`DH-...`) and an unallocated receipt (`PT-...`); the service tests `refund-targets` and `over-refund` prove the data and the credit cap. No browser test opens the refund drawer yet.
- **Pagination and `Chuyển quỹ`.** The table paginates and a transfer saves, but no browser test drives either yet.
- **Proof.** Inspect the PNG captures under `.audit/evidence/` and confirm every step in `pnpm test:e2e tests/e2e/money.spec.ts` passes cleanly.

## Gotchas

- `Phải trả` is not on this screen. It waits for purchasing.
- `Máy thổi` shows the month numbers only. `Chia 50/50 kết quả tháng` is not on the screen.
- `Lập phiếu thu` offers all six receipt categories: `Thu khách`, `Bán phế liệu`, `Hoàn ứng`, `Lãi ngân hàng`, `NCC hoàn tiền`, and `Thu khác`. `Bán phế liệu` and `Lãi ngân hàng` carry no partner and no allocation. `Thu khác` carries an optional partner and no allocation. `NCC hoàn tiền` (`supplier_refund`, TK 331) requires a supplier partner and carries no allocation.
- `Hoàn khách` picks an overpaid posted `Đơn hàng` (`DH-...`) or a posted `Phiếu thu` that still has money left to assign (`PT-...`) directly in the refund target picker.
- The `Phải thu` expanded subtable shows the order code `DH-...`; ordinary lists still hide codes.
- The history tables `Phiếu thu` and `Phiếu chi` paginate cleanly across pages; changing tab, filter, search, or time range resets to page 1. Expanding a partner on `Phải thu` is a nested table and never counts as a paginable row.
- `Chuyển quỹ` does not add a row to any tab. After it saves, the screen shows the transfer code.
- `Ngày` is the day the voucher was created, in Vietnam time.
- A posted `Máy thổi` row that settled the month has no `Hủy phiếu`. The same voucher opened from `Phiếu thu` or `Phiếu chi` can still offer it, and the desk then refuses a locked month.
