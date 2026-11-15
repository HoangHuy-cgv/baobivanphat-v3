# `Tài chính`

`Tài chính` (`/money`) is the cash desk for `Giám đốc` and `Kế toán`. It opens on what customers still owe, then switches between money in, money out, and the `Máy thổi` month. `Kinh doanh` and `Thủ kho` are turned away from the whole screen.

## Sub-features

- `money-receivable` opens the screen on `Phải thu`: a table of `Đối tác | Vai trò | Tổng phát sinh | Đã thu | Còn phải thu`, with the total in the card above it. Clicking a partner expands that partner's orders in place; there is no drawer on this tab.
- `money-time-range` narrows any tab by `Hôm nay`, `7 ngày`, `Tháng này`, or `Tất cả`, and opens on `Tất cả`.
- `money-receive` lists `Phiếu thu` as `Ngày | Đối tác | Phân loại | Số tiền | Tài khoản | Trạng thái`, filters by `Tất cả`, `Nháp`, `Đã ghi sổ`, or `Đã hủy`, and opens a voucher into its full view.
- `money-pay` lists `Phiếu chi` as `Ngày | Đối tượng / Nội dung | Phân loại | Số tiền | Tài khoản | Trạng thái` with the same filters.
- `money-blowing` shows `Doanh thu`, `Chi phí`, `Kết quả tháng`, and `Quỹ Máy thổi` for the chosen `Tháng`, then that month's vouchers as `Ngày | Loại | Phân loại | Số tiền | Tài khoản | Nội dung`.
- `money-compose` opens `Lập phiếu thu` / `Tạo phiếu chi` with `Loại phiếu` as `Phiếu thu`, `Phiếu chi`, or `Chuyển quỹ`. A receipt picks `Phân loại` as `Thu khách`, `Bán phế liệu`, or `Thu khác`, and only `Thu khách` asks for `Đối tác` and one amount per unpaid order; `Bán phế liệu` takes no partner and no allocation, `Thu khác` an optional partner and no allocation. A payment takes `Phân loại` as `Trả tiền NCC`, `Hoàn khách`, `Lương`, `Vận hành`, `Vận chuyển`, or `Chi khác`; a transfer moves money between two accounts and reports the transfer code on the screen instead of adding a row.
- `money-refund-target` lets `Hoàn khách` pick either an overpaid posted order or a posted receipt that still has money to assign, and caps the refund at the customer's credit.
- `money-deep-link` opens `/money?status=draft` on `Phiếu thu` with `Nháp` already chosen, so a saved link lands on the draft receipts rather than on `Phải thu`.
- `money-refusal` shows `Không có quyền` and the `←` way back to every role except `Giám đốc` and `Kế toán`, with no cash data behind it.

## How to get to it (user POV)

- Open `Tài chính` (`/money`) from the sidebar or its card on `/`. The screen opens on `Phải thu` (`money-tab-receivable`), with the time range and the search field above it.
- Switch `Phải thu`, `Phiếu thu` (`money-tab-receive`), `Phiếu chi` (`money-tab-pay`), and `Máy thổi` (`money-tab-blowing`). Each card carries its total.
- On `Phiếu thu` or `Phiếu chi`, filter with `Tất cả`, `Nháp`, `Đã ghi sổ`, `Đã hủy`, and start a voucher with `Lập phiếu thu` or `Tạo phiếu chi`. A receipt opens on `Phân loại` = `Thu khách`; switch it to `Bán phế liệu` or `Thu khác` there.
- Click any voucher row to open its view; on `Máy thổi`, pick the month in `Tháng` first.
- On `Phải thu`, click a partner to expand their orders; click again to close.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Signed in as `Giám đốc` (`0901000003`) or `Kế toán` (`0901000002`). `Kinh doanh` (`0901000004`) and `Thủ kho` (`0901000001`) exist only to prove the refusal.
- A posted receipt and an order with money outstanding make the read interesting; on a fresh database every card is `0 đ` and both tables say `Không có dữ liệu phù hợp`.

- **The four tabs.** Open `/money` as `Giám đốc` and read each card and its columns. Run `pnpm test:e2e tests/e2e/money.spec.ts`. A single capture of the opening state is `node scripts/control-v3.mjs snapshot /money --phone 0901000003`.
- **Draft deep link and the create drawer.** Open `/money?status=draft` with `node scripts/control-v3.mjs open "/money?status=draft" --phone 0901000003`; `Phiếu thu` is selected and `Nháp` is pressed. Then press `Lập phiếu thu` and confirm `Phân loại` offers `Thu khách`, `Bán phế liệu`, `Thu khác`, and `Loại phiếu` offers `Phiếu chi` and `Chuyển quỹ`.
- **The three receipt categories.** Raise one receipt per category: `Thu khách` with a partner and an amount allocated to an order, `Bán phế liệu` with no partner at all, `Thu khác` with the partner left empty. Confirm each lands on `Phiếu thu` with its own `Phân loại`, and that only the customer receipt reduces an order's `Còn phải thu`. `pnpm test:e2e tests/e2e/money.spec.ts` covers all three.
- **Role gate.** Open `/money` as `Kinh doanh` and as `Thủ kho` and read `Không có quyền`; open it as `Kế toán` and read the four cards.
- **Refund target and its cap.** Open `Phiếu chi` → `Hoàn khách` and confirm the picker offers an overpaid posted order and a posted receipt with money left to assign, then exceed the credit and read the refusal.
- **Proof.** Keep the PNG plus ARIA pair under `test-results/evidence/` for the opening tab, the draft deep link, and the refusal, and confirm `pnpm test:e2e tests/e2e/money.spec.ts` exits 0.

## Gotchas

- `Phải trả` is not on this screen. Supplier payables wait for the purchasing flow.
- `Máy thổi` shows the month's numbers only; splitting the result 50/50 is not on the screen.
- Every receipt picks one of three categories. `Thu khách` needs a partner and can be split across that partner's unpaid orders; `Bán phế liệu` carries no partner and never touches an order; `Thu khác` takes an optional partner and still no allocation.
- `Chuyển quỹ` adds no row to any tab. After it saves, the screen shows the transfer code where the voucher would have opened.
- The `Phải thu` expanded subtable shows order codes (`DH-...`); the ordinary voucher lists still hide them.
- A posted `Máy thổi` row that settled its month offers no `Hủy phiếu`; the same voucher opened from `Phiếu thu` or `Phiếu chi` may still offer it, and the desk then refuses because the month is closed.
- `Ngày` is the day the voucher was created, read in Vietnam time.
- Changing tab, filter, search text, or time range returns a list to its first page, and an expanded partner on `Phải thu` never counts as a paginable row.
