# `Đơn hàng`: draft, deposit, confirmation, route, cancellation

`Đơn hàng` (`/sales`) is the live order book. An order starts as a draft for a priced catalog product, collects its deposit as a `Phiếu thu`, is confirmed with `Chốt đơn`, takes its production route on laminated pouches, and stays visible until it is paid in full or cancelled. Everything a role may not do is absent from the drawer rather than refused after a click.

## Sub-features

- `sales-draft-create` opens `Tạo đơn hàng` with `KHÁCH HÀNG` and `NHÓM HÀNG` (`Túi màng ghép`, `Cuộn màng ghép`, `Túi màng đơn`, `Túi NGCS`), a priced-product picker (`Thêm`), a line sheet of `Tên sản phẩm | Số lượng | Đơn giá | Thành tiền`, the 3:4 design frame, the money block (`Tiền hàng`, `VAT 8%`, `Tổng cần thanh toán`, `Đã thu`, `Còn phải thu`), `GHI CHÚ`, `Hủy`, and `Lưu đơn nháp`.
- `sales-price-online` tells a customer-facing role what to do with an item that has no price: the drawer offers `Tạo phiếu Xin giá →` instead of a price, and the item only appears here after that request is priced.
- `sales-receipt-inline` collects a deposit inside the order drawer: four account chips (`Sacombank`, `ACB`, `Vietcombank`, `Tiền mặt`), `Số tiền thu`, and `Lập phiếu thu`, with no reminder banner while the order waits.
- `sales-confirm` runs `Chốt đơn` and either confirms the order (`Đã chốt`, `Đã thu`, `Còn phải thu` updated) or refuses with one Vietnamese sentence naming the missing deposit or the failing order check.
- `sales-edit` reopens the drawer with `Sửa`, requires `Lý do sửa` once the order is confirmed, and locks `KHÁCH HÀNG` once the order is paid or confirmed.
- `sales-route-switch` shows `Tuyến túi màng ghép` on a confirmed laminated-pouch order with three choices (`Tự sản xuất`, `Kết hợp`, `Thương mại`); after purchasing is noted the block reads `Đã khóa`.
- `sales-invoice-flag` toggles `Hóa đơn GTGT` between `Chưa xuất hóa đơn` and `Đã xuất hóa đơn` inside `Chứng từ liên quan`.
- `sales-linked-docs` lists `Chứng từ liên quan (n)` with the source `Xin giá nguồn` and a link `Mở Xin giá`, and offers `Phân bổ ứng trước (n)` when unallocated receipts exist.
- `sales-cancel` offers `Hủy đơn`: a draft cancels with `Xác nhận hủy`, while a confirmed order can only be cancelled by the Director and only when no live child record exists.
- `sales-tabs` separates `Đang xử lý (n)`, `Hoàn thành (n)`, and `Đã hủy (n)`, and every row carries one status: `Nháp`, `Chờ cọc`, `Đã chốt`, `Đã giao đủ`, `Hoàn thành`, or `Đã hủy`. A delivered order with money still owed stays in `Đang xử lý` as `Đã giao đủ`.

## How to get to it (user POV)

- Open `Đơn hàng` (`/sales`) from the sidebar or its card on `/`.
- Switch tabs `Đang xử lý (n)` (`sales-tab-open`), `Hoàn thành (n)` (`sales-tab-done`), and `Đã hủy (n)` (`sales-tab-cancel`); the number is the row count.
- Choose `Tạo đơn hàng` (`sales-create-open`) to open the create drawer.
- Click a row (`Ngày | Khách hàng | Thương hiệu | Số lượng | Trạng thái | Tổng cần thanh toán | Đã thu | Còn phải thu`) to open the view drawer: `In`, the product lines with the tooling row, the 3:4 design thumbnail beside the money block, the inline receipt or the `Tuyến` block, and the collapsible `Chứng từ liên quan`, `Trục in & Quy cách`, and `Lịch sử sửa` sections.
- Footer actions in the view drawer: `Hủy đơn`, `Sửa`, `Chốt đơn`.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Signed in as `Kinh doanh` (`0901000004`) to create and collect, `Kế toán` (`0901000002`) to post, `Quản lý xưởng` (`0901000005`) to set `Tuyến`, `Giám đốc` (`0901000003`) to cancel, or `Thủ kho` (`0901000001`) only to prove the refusal.
- At least one partner, one priced product per group you intend to sell, and a posted receipt exist, because the list is otherwise empty and `Chốt đơn` refuses.

- **Open the list and the create drawer.** Open `/sales` and choose `Tạo đơn hàng`. Run `node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --click sales-create-open`. The drawer shows `KHÁCH HÀNG`, the four group chips, the line sheet, the design frame, the five money rows, `GHI CHÚ`, and `Lưu đơn nháp`; the list has no `STT` column.
- **Draft, deposit, post, confirm.** Create a prepaid draft as `Kinh doanh`, press `Chốt đơn` early to read the refusal, draft a `Phiếu thu` with one of the four account chips, post it as `Kế toán`, then `Chốt đơn` and confirm `Đã chốt` with updated `Đã thu` and `Còn phải thu`. Run `pnpm test:e2e tests/e2e/sales.spec.ts -g "S1-S2-Gate1"`.
- **Cylinder order, route switch, invoice flag, and refusals.** Confirm a rotogravure order, switch `Tuyến` to `Kết hợp` as `Quản lý xưởng` (who sees no create, edit, or cancel control), toggle `Đã xuất hóa đơn` as `Kế toán`, and read the `Không có quyền` screen as `Thủ kho`. Run `pnpm test:e2e tests/e2e/sales.spec.ts -g "S3 Rotogravure"`.
- **Phone 390.** Open `/sales` at `390×844` as `Kinh doanh`, add one priced line, and confirm `Lưu đơn nháp` and then `Chốt đơn` stay visible and tappable with no sideways scroll. Run `pnpm test:e2e tests/e2e/sales.spec.ts -g "S4 Mobile 390"`.
- **Proof.** Reopen the saved order: `Đã thu`, `Còn phải thu`, `Trạng thái`, `Tuyến`, and `Lịch sử sửa (n)` must show the stored values. Keep the PNG plus ARIA pair under `test-results/evidence/sales/`.

## Gotchas

- An order whose specification has never been printed omits the design frame and the print-order choices; an empty frame labelled `Chưa có tệp thiết kế` is the normal state of a new draft, not an error.
- An unpriced catalog item cannot be sold from this screen. It must go through `Xin giá` first; the drawer says so with `Tạo phiếu Xin giá →`.
- Custom `Túi màng ghép` and `Cuộn màng ghép` accept several print-design lines only when they share one identical physical specification; `Túi NGCS` and `Túi màng đơn` orders share one `Thương hiệu`.
- `Tuyến` appears only on a confirmed laminated-pouch order, and only `Giám đốc` and `Quản lý xưởng` can set it. A reader who sees `Chưa chọn tuyến` as text is signed in as a role that may not choose it.
- A draft waiting for its deposit shows no reminder banner and no explanatory paragraph; the four account chips plus the amount are the whole next step.
- `Hủy đơn` on a draft asks `Xác nhận hủy`; on a confirmed order it is Director-only and is refused while a live child record exists.
- The `Đang xử lý` tab holds drafts, orders awaiting a deposit, and delivered orders with money still owed. An order does not leave it merely because it was delivered.
