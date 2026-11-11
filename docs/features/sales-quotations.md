# Sales quotations (Xin giá)

Sales quotations (`Xin giá` / `/quotations`, code `BG-YYMM-NNN`) hold inquiries for uncataloged custom specs or existing unpriced catalog SKUs before any product is minted with a commercial `SP-NNNNN` code or ordered on `Đơn hàng` (`/sales`).

## Sub-features

- `quote-create-and-lock` creates a `Chờ tính giá` (`pending_price`) request across one or more lines sharing one `productGroup` and one `printType`, locking group and print chips after line 1, supporting up to 6 decimals on `kg`/`m` via `quantity_micros` and integers on `túi`, capturing `Đã có trục | Chưa có trục` + `Số màu` on `rotogravure`, and restricting `tui_ngcs` strictly to existing unpriced catalog SKUs.
- `quote-workshop-pricing` lets `workshop_manager` and `director` enter per-line `Đơn giá` + `MOQ`, optional cylinder unit prices (`Chưa có trục` `rotogravure`), or `Phí khuôn in` (`offset`), stamping `Đã có giá` (`priced`) with a 15-day Vietnam-timezone expiry (`expires_at`), or `Từ chối` (`rejected`) with a required reason (`sales` receives `403` on pricing).
- `quote-moq-and-conversion` lets `sales` (own customer book), `accountant`, and `director` convert an unexpired `Đã có giá` quotation (`Chuyển thành đơn hàng`), enforcing `quantity >= MOQ` per line (`below_moq`) and `Thương hiệu` on bulk groups, atomically creating/pricing customer-owned catalog `Product` (`SP-NNNNN`) records, and opening a `draft` `Đơn hàng` (`DH-YYMM-NNN`) carrying first-order `Trục in` (`new_print`) or one-time `offset` `Khuôn in` (`pending_plate_fee`).
- `quote-expiry-decline-and-cancel` transitions expired quotes to `Hết hạn` (`expired`), lets `sales`/`accountant`/`director` mark customer-declined quotes `Từ chối` or cancel unconverted quotes `Đã hủy`, isolates `sales` to own customers (`403`), and refuses `warehouse`.

## How to get to it (user POV)

- Open `/quotations`. The sidebar label `Xin giá` sits directly above `Đơn hàng`.
- Tabs are `Chờ tính giá` (`quote-tab-pending`), `Đã có giá` (`quote-tab-priced`), and `Lịch sử` (`quote-tab-history`). Columns are `Ngày`, `Khách hàng`, `Nhóm hàng`, `Kiểu in`, `Số dòng`, `Hạn xin giá`, and `Trạng thái`.
- Choose `Tạo xin giá` (`quote-create-open`) to open the `540px` creation drawer (`quote-form-submit`).
- Click any quotation row (`quote-row-BG-YYMM-NNN`) to open its view drawer with spec details, `Báo giá xưởng` (`quote-workshop-price-form`), `Chuyển thành đơn hàng` (`quote-convert-form`), and `Lịch sử sửa`.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Seeded employees (`0901000003` Director, `0901000004` Sales, `0901000005` Workshop Manager, `0901000002` Accountant, `0901000001` Warehouse) exist.

- **Create multi-line request, verify lock & workshop pricing, enforce MOQ, and convert to draft DH.** Create a 2-line `laminated_roll` `rotogravure` `Chưa có trục` request as Sales (`0901000004`), price all lines + cylinder unit price as Workshop Manager (`0901000005`), verify below-MOQ conversion refusal, then convert at `>= MOQ` and open `/sales?open=<orderId>` (`Chờ cọc` + `Trục in` row). Run `pnpm test:e2e tests/e2e/quotations.spec.ts -g "Q1 Xin giá"`.
- **Verify offset one-time plate fee carry, rejection reason, and role boundaries.** Convert an `offset` quotation carrying `plateFee`, verify `pending_plate_fee` clears on `Confirm`, reject a pending quotation with reason as Workshop Manager, verify `accountant` read access, and verify `warehouse` hits `screen-refusal` at `/quotations`. Run `pnpm test:e2e tests/e2e/quotations.spec.ts -g "Q2 Offset"`.
- **Proof.** Check PNG + ARIA artifacts in `test-results/evidence/quotations/` (`q1-sales-pending-list`, `q2-workshop-pricing-drawer`, `q3-sales-priced-convert-drawer`, `q4-converted-order-view`).

## Gotchas

- `tui_ngcs` excludes ad-hoc new specs on `/quotations`; only unpriced `tui_ngcs` SKUs created in Catalog can be quoted.
- Attempting to include an already-priced SKU (`selling_price !== null`) in `Xin giá` is refused (`invalid_spec`); priced SKUs go straight to `Đơn hàng`.
- Converting an unexpired `Đã có giá` quotation checks `duplicate_name` against active catalog names before minting any `SP-NNNNN` or `DH-YYMM-NNN` code.
