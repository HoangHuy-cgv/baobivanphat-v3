# Tài chính

`Tài chính` is the cash desk for `Giám đốc` and `Kế toán`. It shows what customers still owe, the cash vouchers in and out, and the `Máy thổi` month. `Kinh doanh` and `Thủ kho` are turned away.

## Sub-features

- `money-receivable` opens on `Phải thu`. Four cards switch the tabs. The `Phải thu` card reads `Tổng phải thu`. A partner row expands in place. That tab has no drawer. The time range opens on `Tất cả`.
- `money-receive` lists `Phiếu thu` by `Ngày`, `Đối tác`, `Phân loại`, `Số tiền`, `Tài khoản`, and `Trạng thái`. `?status=draft` on `/money` opens this tab with `Nháp` selected. The card shows the posted total.
- `money-pay` lists `Phiếu chi` by `Ngày`, `Đối tượng / Nội dung`, `Phân loại`, `Số tiền`, `Tài khoản`, and `Trạng thái`.
- `money-blowing` shows `Doanh thu`, `Chi phí`, `Kết quả tháng`, and `Quỹ Máy thổi`, then the posted rows for the chosen month.
- `money-compose` opens `Lập phiếu thu` with `Thu khách`, `Bán phế liệu`, or `Thu khác`. `Phiếu chi` can record `Trả tiền NCC`, `Hoàn khách`, `Lương`, `Vận hành`, `Vận chuyển`, or `Chi khác`, or move cash with `Chuyển quỹ`. The categories are the closed registry in [money.md §1.4](../business/money.md).
- `money-refusal` shows the no-permission screen to every role except `Giám đốc` and `Kế toán`, and shows no money tabs.

## How to get to it (user POV)

- Open `Tài chính` (`/money`) from the sidebar. The screen opens on the `Phải thu` card (`money-tab-receivable`), under the time range and the search field.
- Switch `Phiếu thu` (`money-tab-receive`), `Phiếu chi` (`money-tab-pay`), and `Máy thổi` (`money-tab-blowing`).
- On `Phiếu thu` or `Phiếu chi`, filter `Tất cả`, `Nháp`, `Đã ghi sổ`, or `Đã hủy`. A link to `/money?status=draft` lands on `Phiếu thu` with `Nháp` pressed.
- Choose `Lập phiếu thu` or `Tạo phiếu chi` to open the create drawer. `Loại phiếu` is `Phiếu thu`, `Phiếu chi`, or `Chuyển quỹ`.
- Click a `Phiếu thu`, `Phiếu chi`, or `Máy thổi` row to open its view. `Phải thu` only expands the partner.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Signed in as Director (`0901000003`), Accountant (`0901000002`), Sales (`0901000004`), or Warehouse (`0901000001`).

- **Open the four tabs.** Sign in as Director and open `/money`. Confirm the `Phải thu` card, `Tổng phải thu` on that card, the time range, and the four cards. Click each card and read its columns. Run `pnpm test:e2e tests/e2e/money.spec.ts`.
- **Draft deep link and create drawer.** Open `/money?status=draft`. Confirm `Phiếu thu` is selected and `Nháp` is pressed. Click `Lập phiếu thu` and confirm the drawer opens with `Thu khách`. The UI slice adds the `Bán phế liệu` and `Thu khác` choices and their assertions; the backend contract is already proven by the money service tests.
- **Role gate.** Open `/money` as Sales or Warehouse and confirm the refusal screen with no money tabs. Open it as Accountant and confirm the four tabs.
- **Refund target.** Open `Phiếu chi` → `Hoàn khách` and confirm the picker lists an overpaid order (`DH-...`) and an unallocated receipt (`PT-...`). The service test `refund-targets` proves both, and `over-refund` proves the credit cap.
- **Proof.** Inspect the PNG captures under `test-results/evidence/`. The spec above is the UI check. `pnpm exec vitest run src/modules/money` is the API/domain check; `pnpm check` is the full gate (docs, types, lint, all unit tests).

## Gotchas

- `Phải trả` is not on this screen. It waits for purchasing.
- `Máy thổi` shows the month numbers only. `Chia 50/50 kết quả tháng` is not on the screen.
- `Lập phiếu thu` offers `Thu khách`, `Bán phế liệu`, and `Thu khác`. `Bán phế liệu` carries no partner and no allocation; `Thu khác` carries an optional partner and no allocation.
- `Hoàn khách` picks an overpaid posted `Đơn hàng` (`DH-...`) or a posted `Phiếu thu` that still has money left to assign (`PT-...`). Both targets come from `GET /api/money/refund-targets`.
- The `Phải thu` expanded subtable shows the order code `DH-...`; ordinary lists still hide codes.
- The history tables `Phiếu thu` and `Phiếu chi` paginate on the server; changing tab, filter, search, or time range resets to page 1. Expanding a partner on `Phải thu` is a nested table and never counts as a paginable row.
- `Chuyển quỹ` does not add a row to any tab. After it saves, the screen shows the transfer code.
- `Ngày` is the day the voucher was created, in Vietnam time.
- A posted `Máy thổi` row that settled the month has no `Hủy phiếu`. The same voucher opened from `Phiếu thu` or `Phiếu chi` can still offer it, and the desk then refuses a locked month.
