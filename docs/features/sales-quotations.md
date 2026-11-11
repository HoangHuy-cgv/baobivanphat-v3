# Sales quotations (`Xin giá`)

Sales quotations (`Xin giá` at `/quotations`, positioned directly above `Đơn hàng`) let sales staff, accountants, and the Director request pricing on custom packaging specs or unpriced catalog items, let the Workshop Manager or Director quote unit prices, MOQ, and tooling fees, and convert accepted quotes into catalog products and draft orders without cluttering live `Đơn hàng`.

## Sub-features

- `quote-create-and-spec` creates a `Chờ tính giá` request across one or more items sharing a single packaging group and print method, locking group chips after the first line and capturing full user-visible technical specs (**Nhóm hàng, Kiểu túi, Kích thước, Chất liệu / Cấu trúc màng, Phụ kiện, Kiểu in, Trạng thái trục & Số màu, Ảnh mẫu, Ghi chú**) or selecting existing unpriced catalog products.
- `quote-workshop-pricing` lets Workshop Manager or Director enter per-item `Đơn giá`, `MOQ`, cylinder unit price (`In trục` when `Chưa có trục`), or plate fee (`In offset`), moving the request to `Đã có giá` with a 15-day validity window, or rejecting with a reason.
- `quote-convert-to-order` lets Sales (own customers), Accountant, or Director convert an unexpired `Đã có giá` quote (`Chuyển thành đơn hàng`), checking `Số lượng >= MOQ` per item and `Thương hiệu` when required, creating customer-owned products in `Danh mục` and opening a draft `Đơn hàng`.
- `quote-history-and-scope` isolates rejected, expired, and cancelled requests under `Lịch sử` and limits Sales users strictly to their own customer book while refusing Warehouse (`Kho`).

## How to get to it (user POV)

- Open `Xin giá` (`/quotations`) from the sidebar right above `Đơn hàng`.
- Switch between `Chờ tính giá` (`quote-tab-pending`), `Đã có giá` (`quote-tab-priced`), and `Lịch sử` (`quote-tab-history`).
- Choose `Tạo xin giá` (`quote-create-open`) to open the `540px` creation drawer matching the standard form template.
- Click any row in the 7-column list (`Ngày | Khách hàng | Nhóm hàng | Kiểu in | Số dòng | Hạn xin giá | Trạng thái`) to open the `540px` view drawer for pricing, rejection, editing, cancellation, conversion, `In`, and `Lịch sử sửa`.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Signed in as Sales (`0901000004`), Workshop Manager (`0901000005`), Accountant (`0901000002`), Director (`0901000003`), or Warehouse (`0901000001`).

- **Open quotations workspace and inspect sidebar order.** Open `/quotations` as Sales (`0901000004`). Confirm `Xin giá` sits right above `Đơn hàng` and no `STT` column renders. Run `node scripts/control-v3.mjs snapshot /quotations --phone 0901000004 --click quote-create-open`.
- **Create, workshop price, enforce MOQ, and convert.** As Sales, create a multi-line request, verify group chips lock after line 1 and decimals work on `kg`/`m`; as Workshop Manager, open the pending row, review complete product specs, enter `Đơn giá`, `MOQ`, and cylinder price (`Lưu xin giá`); as Sales, confirm below-MOQ conversion refuses, then convert at `>= MOQ` and open the new draft `Đơn hàng`. Run `pnpm test:e2e tests/e2e/quotations.spec.ts -g "Q1 Xin giá"`.
- **Offset fee carry, rejection, cancellation, and refusals.** Verify one-time offset plate fee conversion, Workshop Manager rejection with reason, and Warehouse refusal (`Không có quyền`). Run `pnpm test:e2e tests/e2e/quotations.spec.ts -g "Q2 Offset"`.
- **Proof.** Capture list, workshop pricing drawer, conversion drawer, and converted order PNG + ARIA artifacts under `test-results/evidence/quotations/`, and reopen both the converted quotation in `Lịch sử` and created product in `Danh mục`.

## Gotchas

- Ready-to-order stock bags (`Túi NGCS`) cannot invent brand-new specs in `Xin giá`; users pick existing unpriced catalog SKUs only. Already-priced products belong directly on `Đơn hàng`.
- Duplicate product names matching active catalog products are refused when saving or converting.
- **Open alignment gap pending next code fix:** The current `/quotations` create and view drawers still miss the `Chất liệu` (cấu trúc màng) input/display and render a custom metadata grid (`Mã xin giá / Nhóm hàng...`) + card headings (`BÁO GIÁ XƯỞNG`, `CHUYỂN THÀNH ĐƠN HÀNG`) plus abbreviated spec summaries instead of strictly matching the signed-off drawer template with complete `Kiểu túi`, `Kích thước`, `Chất liệu`, and `Phụ kiện` details.
