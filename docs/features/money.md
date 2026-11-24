# Tài chính & Máy thổi

`Tài chính` (`/money`) is the cash and accounts hub for `Giám đốc` and `Kế toán`. It presents 4 single-label + single-value KPI cards as tab switchers: `Sổ quỹ`, `Phải thu`, `Còn phải trả`, and `Tài khoản`. Standalone `Máy thổi` (`/blowing`) is a dedicated hub for blowing machine monthly P&L and fund tracking. `Kinh doanh` and `Thủ kho` are turned away from both.

## Sub-features

- `money-cashbook` opens on `Sổ quỹ` by default. Lists vouchers by `Ngày`, `Đối tượng / Nội dung`, `Phân loại`, `Phiếu thu`, `Phiếu chi`, `Tài khoản`, and `Trạng thái`. Filterable by cash direction (`Tất cả`, `Phiếu thu`, `Phiếu chi`) and status (`Tất cả`, `Nháp`, `Chờ duyệt`, `Đã ghi sổ`, `Đã hủy`). `?status=draft` lands here with `Nháp` selected. Single CTA `Lập phiếu` opens the create drawer.
- `money-receivable` lists customer receivables in a 6-column aligned-expand table: `Đối tượng / Đơn hàng`, `Chính sách / Giao hàng`, `Tổng phát sinh`, `Đã thu`, `Còn phải thu`, and `Hóa đơn`. Expanding a partner reveals order line summaries with interactive invoice toggle checkboxes. Zero machine codes (`DH-`) appear in lists.
- `money-payable` displays vendor payables in a 6-column aligned-expand table. When empty, it displays a clean empty state and the KPI card displays `"—"`.
- `money-accounts` lists financial accounts in a 5-column expandable table: `Tài khoản`, `Số giao dịch`, `Phiếu thu`, `Phiếu chi`, and `Số dư`. Expanding an account reveals newest-first posted vouchers and internal transfers. Clicking a voucher opens its detail drawer.
- `money-blowing` is the standalone `/blowing` hub with month selector, search, CTA `Lập phiếu`, 4 static KPI cards (`Doanh thu`, `Chi phí`, `Kết quả tháng`, `Quỹ Máy thổi`), and a flat 6-column table (`Ngày`, `Nội dung`, `Phân loại`, `Thu`, `Chi`, `Tài khoản`).
- `money-compose` opens `Lập phiếu` across all tabs and routes (`Phiếu thu`, `Phiếu chi`, or `Chuyển quỹ`). On `/blowing`, the default accounting unit is set to `blowing_machine`.
- `money-refusal` shows the refusal screen to unauthorized roles (`Kinh doanh`, `Thủ kho`) on both `/money` and `/blowing`.

## How to get to it (user POV)

- Open `Tài chính` (`/money`) from the sidebar or home page. The screen opens on `Sổ quỹ` (`money-tab-cashbook`).
- Switch between the 4 KPI cards: `Sổ quỹ`, `Phải thu`, `Còn phải trả`, and `Tài khoản`.
- On `Sổ quỹ`, filter by direction (`Tất cả`, `Thu`, `Chi`) or status (`Tất cả`, `Nháp`, `Chờ duyệt`, `Đã ghi sổ`, `Đã hủy`). A link to `/money?status=draft` lands on `Sổ quỹ` with `Nháp` pressed.
- On `Phải thu`, click an aligned expand caret to view orders for a partner and toggle invoice status.
- On `Tài khoản`, expand an account to see its transaction and transfer history.
- Open `Máy thổi` (`/blowing`) from the sidebar or home page to view blowing machine revenue, expenses, result, and fund balance by month.
- Choose `Lập phiếu` on `/money` or `/blowing` to open the voucher drawer.

## Driving it with Playwright & control-v3

- **Open the four tabs.** Sign in as Director and open `/money`. Confirm the 4 KPI cards (`Sổ quỹ`, `Phải thu`, `Còn phải trả`, `Tài khoản`), strictly 1 label + 1 value per card, and the single CTA `Lập phiếu`. Switch through each tab and verify headers. Expand a partner on `Phải thu`, verify child order has summary and NO `DH-` code, toggle invoice status and verify persistence. Expand `Tài khoản` to inspect child transactions. Run `pnpm test:e2e tests/e2e/money.spec.ts`.
- **Standalone `/blowing`.** Open `/blowing` via sidebar or URL. Confirm the 4 static KPI cards (`Doanh thu`, `Chi phí`, `Kết quả tháng`, `Quỹ Máy thổi`) and table headers. Verify `Máy thổi` appears on the home page card strip.
- **Draft deep link and create drawer.** Open `/money?status=draft`. Confirm `Sổ quỹ` is selected and `Nháp` is pressed. Click `Lập phiếu`, verify drawer opens, switch to `NCC hoàn tiền` (`331`), verify required supplier picker, submit and confirm receipt opens in detail drawer.
- **Role gate.** Open `/money` and `/blowing` as Sales or Warehouse and confirm refusal. Open as Accountant and confirm all tabs and routes are accessible.
- **Proof.** Read the CI `e2e-screenshots-<shard>` artifact and confirm every test in `tests/e2e/money.spec.ts` passed in the CI run on the head commit.

## Gotchas

- `Còn phải trả` sums unpaid `Đơn mua hàng` and `Phiếu gửi in` balances per supplier, and shows `"—"` on the KPI card with an empty-state message only when no open payables exist.
- Expanding a partner on `Phải thu`, a supplier on `Còn phải trả`, or an account on `Tài khoản` keeps the current table page intact and reserves space for the expanded detail rows.
- Toggling the `Đã xuất hóa đơn` checkbox on an expanded `Phải thu` order updates the row in place without collapsing the partner.
- `Chuyển quỹ` transfers are visible inside the expanded `Tài khoản` rows and update account balances live.
- `Ngày` is the date the voucher was created, in Vietnam time.
