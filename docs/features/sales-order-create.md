# Sales order lifecycle (`Đơn hàng`)

Sales orders (`/sales`) manage live customer orders for priced catalog products from draft creation through receipt voucher collection (`PT`), confirmation (`Chốt đơn`), route selection on laminated pouches, pre-child edits, and cancellation.

## Sub-features

- `sales-draft-create` opens a `540px` creation drawer matching the signed-off order template (`Khách hàng` + `Thương hiệu`, 4 group chips locking after line 1, conditional 3 print-order chips, product picker, 4-column lines sheet with decimal `kg`/`m` or integer `túi` and applicable `Trục in`/`Khuôn in` row, 3:4 sample design frame beside 5 money rows, `Ghi chú`), saving every new order as draft.
- `sales-receipt-and-confirm` keeps the view drawer clean without unsolicited reminder banners, lets Sales draft a receipt (`Nháp`) or Accountant/Director record/post receipts directly via a minimal inline control (**4 account chips `Tiền mặt | Sacombank | ACB | Vietcombank`, amount input, and `Lập phiếu thu` button**), and lets authorized roles click `Chốt đơn` (surfacing a clear Vietnamese refusal only if required deposit or order checks fail).
- `sales-route-switch` lets Workshop Manager and Director switch the 3-button `Tuyến` (`Tự sản xuất | Kết hợp | Thương mại`) on confirmed laminated-pouch orders before purchasing or production begins, while blocking Workshop Manager from creating, editing, or cancelling orders.
- `sales-edit-history-and-cancel` locks `Khách hàng` once paid or confirmed, requires `Lý do sửa` on confirmed pre-child edits (`Kế toán`/`Giám đốc`), toggles `Đã xuất hóa đơn` and manages linked vouchers inside `<details> Chứng từ liên quan`, and enforces Director-only cancellation on confirmed orders (blocking when live child records exist).

## How to get to it (user POV)

- Open `Đơn hàng` (`/sales`) from the sidebar.
- Switch tabs `Đang xử lý` (`sales-tab-open`), `Hoàn thành` (`sales-tab-done`), and `Đã hủy` (`sales-tab-cancel`); post-delivery orders with open receivables remain in `Đang xử lý` until paid in full.
- Choose `Tạo đơn hàng` (`sales-create-open`) to open the `540px` create drawer.
- Click any row (`Ngày | Khách hàng | Thương hiệu | Số lượng | Trạng thái | Tổng cần thanh toán | Đã thu | Còn phải thu`) to open the `540px` view drawer with `In`, borderless product lines + tooling row, 3:4 design thumbnail (zoomable) beside the 5 money lines, inline receipt or `Tuyến` action, collapsed `<details>` (`Chứng từ liên quan`, `Trục in & Quy cách`, `Lịch sử sửa`), and footer actions (`Hủy đơn`, `Sửa`, `Chốt đơn`).

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Signed in as Director (`0901000003`), Accountant (`0901000002`), Sales (`0901000004`), Workshop Manager (`0901000005`), or Warehouse (`0901000001`).

- **Open list and create drawer.** Open `/sales` and click `Tạo đơn hàng`. Run `node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --click sales-create-open`. Confirm zero `STT` column and confirm the drawer follows the signed-off template.
- **Draft creation, inline receipt collection, approval, and confirm.** Create a prepaid draft as Sales (`0901000004`), attempt `Chốt đơn` prematurely (refused), create a draft `PT` (`Tiền mặt` / `Sacombank` / `ACB` / `Vietcombank`), approve `Ghi sổ` as Accountant (`0901000002`), then click `Chốt đơn` and verify `Đã chốt` plus updated `Đã thu` and `Còn phải thu`. Run `pnpm test:e2e tests/e2e/sales.spec.ts -g "S1-S2-Gate1"`.
- **Cylinder deposit order, Workshop Manager route switch, invoice flag, and refusals.** Confirm a rotogravure cylinder order, verify Workshop Manager sees no create/edit/cancel buttons while switching `Tuyến` (`Kết hợp`), toggle `Đã xuất hóa đơn` as Accountant, confirm cross-customer custom product refusal, and confirm Warehouse sees `Không có quyền`. Run `pnpm test:e2e tests/e2e/sales.spec.ts -g "S3 Rotogravure"`.
- **Proof.** Inspect PNG + ARIA captures under `test-results/evidence/sales/` and reopen the updated order drawer to confirm persisted `Đã thu`, `Còn phải thu`, `Tuyến`, and `Lịch sử sửa`.

## Gotchas

- Orders with unprinted specifications omit the design image frame and print-order type buttons cleanly.
- Unpriced catalog items must go through `Xin giá` before they appear in `Đơn hàng`.
- Custom `Túi màng ghép` and `Cuộn màng ghép` orders accept multiple print-design lines only when they share one identical physical specification and allow per-line design file paths; mass-market `Túi NGCS` and `Túi màng đơn` orders share one `Thương hiệu` and display `Sản phẩm · Thương hiệu` cleanly per row.
- No unsolicited Gate reminder banners or explanatory receipt instructions are shown on unpaid drafts: Accountant and Director pick one of the 4 inline account chips (`Tiền mặt | Sacombank | ACB | Vietcombank`), enter the amount, and submit `Lập phiếu thu` directly.
