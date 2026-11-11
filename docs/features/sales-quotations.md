# Sales quotations (`Xin giá`)

Sales quotations (`Xin giá` at `/quotations`, positioned directly above `Đơn hàng`) let sales staff, accountants, and the Director request pricing on custom packaging specs or unpriced catalog items, let the Workshop Manager or Director quote unit prices, MOQ, and tooling fees, and convert accepted quotes into catalog products and draft orders without cluttering live `Đơn hàng`.

## Sub-features

- `quote-create-and-spec` creates a `Chờ tính giá` request across **3 product groups (`Túi màng đơn`, `Túi màng ghép`, `Cuộn màng ghép`)** and one print method, locking group and print chips after the first line and capturing full user-visible technical specs (**Nhóm hàng, Kiểu túi, Kích thước, Cấu trúc màng / Chất liệu, Phụ kiện, Kiểu in, Trạng thái trục & Số màu, Tệp mẫu, Ghi chú**) or picking unpriced catalog products.
- `quote-workshop-pricing` lets Workshop Manager or Director review the Spec Cockpit and enter `Giá chưa VAT` + `MOQ` (one shared price + MOQ across custom print variants, or per-item for single-film quotes), plus cylinder unit price + quantity (`In trục` when `Chưa có trục`) or plate fee (`In offset`), moving the request to `Đã có giá` with a 15-day validity window, or rejecting with a reason.
- `quote-convert-to-order` lets Sales (own customers), Accountant, or Director convert an unexpired `Đã có giá` quote (`Chuyển thành đơn`), checking `Số lượng >= MOQ` per item and `Thương hiệu` when required, minting brand-tagged custom products (`Tên sản phẩm - Thương hiệu`) in `Danh mục`, and opening a draft `Đơn hàng`.
- `quote-history-and-scope` isolates rejected, expired, and cancelled requests under `Lịch sử` and limits Sales users strictly to their own customer book while refusing Warehouse (`Kho`).

## How to get to it (user POV)

- Open `Xin giá` (`/quotations`) from the sidebar right above `Đơn hàng`.
- Switch between `Chờ tính giá` (`quote-tab-pending`), `Đã có giá` (`quote-tab-priced`), and `Lịch sử` (`quote-tab-history`).
- Choose `Tạo xin giá` (`quote-create-open`) to open the `540px` `Tạo báo giá` drawer with clickable chip groups, dimension strip, 4-layer film structure bar + `Chất liệu` box, quantity + `+ Thêm dòng`, variant list, design frame, and note box.
- Click any row in the 7-column list (`Ngày | Khách hàng | Nhóm hàng | Kiểu in | Sản phẩm | Hạn xin giá | Trạng thái`) to open the `540px` view drawer for the Spec Cockpit, pricing inputs or 5-row price breakdown, rejection, editing, cancellation, 2-step conversion, `In`, and `Lịch sử sửa`.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Signed in as Sales (`0901000004`), Workshop Manager (`0901000005`), Accountant (`0901000002`), Director (`0901000003`), or Warehouse (`0901000001`).

- **Open quotations workspace and inspect sidebar order.** Open `/quotations` as Sales (`0901000004`). Confirm `Xin giá` sits right above `Đơn hàng`, zero `STT` column renders, and `Túi NGCS` is omitted from the group chips. Run `node scripts/control-v3.mjs snapshot /quotations --phone 0901000004 --click quote-create-open`.
- **Create multi-variant custom quote, workshop price, enforce MOQ, and convert.** As Sales, fill `Khách hàng + Thương hiệu`, pick `Túi màng ghép`, closure/feature chips, `In trục (Chưa có trục)`, dimensions, film structure, and add two design variants sharing the physical spec (`Gửi tính giá →`); verify `Túi NGCS` API quote creation refuses (`400`); as Workshop Manager, inspect the Spec Cockpit (`Cấu trúc màng`, `Quy cách túi`, `Kích thước`), enter shared `Giá chưa VAT`, `MOQ`, and `Trục chưa VAT` (`✓ Duyệt giá`); as Sales, inspect the 5-row price breakdown, click `Chuyển thành đơn`, verify below-MOQ conversion refuses, then convert at `>= MOQ` and open the new draft `Đơn hàng` showing zero idle reminders and inline 4 account chips + amount + `Lập phiếu thu`. Run `pnpm test:e2e tests/e2e/quotations.spec.ts -g "Q1 Xin giá"`.
- **Offset fee carry, rejection, cancellation, and refusals.** Verify one-time offset plate fee conversion on `Túi màng đơn`, Workshop Manager rejection with reason, and Warehouse refusal (`Không có quyền`). Run `pnpm test:e2e tests/e2e/quotations.spec.ts -g "Q2 Offset"`.
- **Proof.** Capture create drawer, list, workshop pricing drawer, conversion drawer, and converted order PNG + ARIA artifacts under `test-results/evidence/quotations/`, and verify the converted draft order link from `Lịch sử`.

## Gotchas

- `Túi NGCS` is excluded from `Xin giá` (both UI and API): ready-to-order stocked bags already carry catalog prices and enter `Đơn hàng` directly.
- Custom `Túi màng ghép` and `Cuộn màng ghép` lines within one quote must share identical physical specifications (varying only in print design variant) and embed `Thương hiệu` in their saved product names.
- Duplicate product names matching active catalog products are refused when saving or converting.
