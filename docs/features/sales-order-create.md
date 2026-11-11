# Sales order lifecycle

Sales (`Đơn hàng` / `/sales`) handles real commercial orders (`DH-YYMM-NNN`) for already-cataloged, priced products: creating drafts (`Bắt đầu luôn là Nháp`), enforcing Gate 1 `PT` deposits (`money` module) for `prepaid` customers (`Chờ cọc`), confirming to `Đã chốt` (`sale`), switching `Tuyến` (`workshop_manager`/`director`), tracking deliverables & receivables (`postpaid` stays in `Đang xử lý` until paid in full), pre-child edits (`accountant`/`director` with `Lý do sửa`), and cancellations.

## Sub-features

- `sales-draft-create` creates an order that always lands in `draft` (never auto-confirming), enforces same-`productGroup` and same-`printType` line cohesion (`mixed_product_group`, `mixed_print_type`), filters custom-owned SKUs (`laminated_pouch`, `laminated_roll`) to the selected customer (`invalid_customer_product`), requires `Thương hiệu` on bulk groups (`missing_brand`), supports up to 6 decimals on `kg`/`m` via `quantity_micros`, and keeps tooling inputs (`Trục in` / `Khuôn in`) visible inside `.order-lines` (`sales` sees read-only tooling).
- `sales-gate1-pt-and-confirm` tracks `PT` deposits (`sales` drafts, `accountant`/`director` approves `Ghi sổ`), enforces `100%` rotogravure `Trục in` before `50%` total deposit (`print_tool_unpaid` before `gate1_prepaid_unpaid`) on `prepaid` customers while allowing `postpaid` orders to confirm directly (`Chốt đơn`) and carry open `order_receivable`.
- `sales-workspace-and-route` loads `Bước tiếp theo` (`Lập phiếu thu`, `Phân bổ tiền ứng trước`, 3-button `Tuyến` switcher for `laminated_pouch` editable by `workshop_manager`/`director`) and `Chứng từ liên quan` (`PT` drafts with inline `Ghi sổ` / `Hủy phiếu`, `Đã xuất hóa đơn` toggle, and source `BG-YYMM-NNN` link).
- `sales-confirmed-edit-and-locks` blocks `workshop_manager` from creating, editing, or cancelling `Đơn hàng` (`403 no_permission`), locks `Khách hàng` on paid drafts and `sale` orders, enforces `amount_below_paid`, requires `Lý do sửa` on `sale` edits before live children exist, auto-resolves/attaches `reprint` design files, and refuses confirmed cancellation when children exist (`409 live_children` newest-first).

## How to get to it (user POV)

- Open `/sales`. The sidebar label is `Đơn hàng`.
- Tabs are `Đang xử lý` (`sales-tab-open`), `Hoàn thành` (`sales-tab-done`), and `Đã hủy` (`sales-tab-cancel`). Columns are `Ngày`, `Khách hàng`, `Thương hiệu`, `Số lượng`, `Trạng thái` (`Chờ cọc | Nháp | Đã chốt | Đã giao đủ | Hoàn thành | Đã hủy`), `Tổng cần thanh toán`, `Đã thu`, and `Còn phải thu`.
- Choose `Tạo đơn hàng` (`sales-create-open`) to open the `540px` creation drawer.
- Click any order row (`sales-row-DH-YYMM-NNN`) to open its view drawer with `.order-lines` + tooling row, portrait design frame (`no_print` omits it), money breakdown, open `Bước tiếp theo` panel (`sales-next-step`), `<details> Chứng từ liên quan`, `Trục in & Quy cách`, and `Lịch sử sửa`.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Seeded employees (`0901000003` Director, `0901000004` Sales, `0901000002` Accountant, `0901000005` Workshop Manager, `0901000001` Warehouse) exist.

- **Prepaid Gate 1 PT workflow (`Chờ cọc -> Nháp -> Đã chốt`).** Create a `prepaid` `tui_ngcs` draft as Sales (`0901000004`), verify `Chờ cọc` pill and Gate 1 confirm refusal, draft a `PT` (`sales-open-record-pt`) keeping `orderPaid = 0`, approve `Ghi sổ` as Accountant (`0901000002`), and confirm `Chốt đơn` (`sales-confirm`) moving to `Đã chốt`. Run `pnpm test:e2e tests/e2e/sales.spec.ts -g "S1-S2-Gate1"`.
- **Rotogravure cylinder Gate 1, QLSX route switch, workshop commercial lock & customer ownership.** Verify `print_tool_unpaid` vs `gate1_prepaid_unpaid`, QLSX (`0901000005`) missing `sales-create-open`/`sales-edit-start`/`sales-cancel-start` while switching `Tuyến` via `sales-route-combine`, Accountant toggling `Đã xuất hóa đơn`, `invalid_customer_product` on cross-customer custom SKU, and Warehouse `screen-refusal`. Run `pnpm test:e2e tests/e2e/sales.spec.ts -g "S3 Rotogravure"`.
- **Proof.** Check PNG + ARIA artifacts under `test-results/evidence/sales/` (`s1-prepaid-cho-coc-view`, `s2-confirmed-order`, `s3-workshop-route-selector`).

## Gotchas

- `Đơn hàng` refuses catalog SKUs where `sellingPrice === null` (`line_missing_price`); quote those on `/quotations` (`Xin giá`) first.
- Every new order lands in `draft` regardless of whether its catalog SKU already has a price.
- `postpaid` orders stay in `Đang xử lý` (`Đã giao đủ`) until `order_receivable === 0`, even after delivery is 100% full.
