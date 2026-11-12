# Sales quotations (`Xin giá`)

Sales quotations (`Xin giá` at `/quotations`, positioned directly above `Đơn hàng`) let sales staff, accountants, and the Director request pricing on custom packaging specs or unpriced catalog items. The Workshop Manager or Director quotes unit prices, MOQ, and tooling fees. Accepted quotes convert into catalog products and draft orders without cluttering live `Đơn hàng`.

## Sub-features

- `quote-create-and-spec` creates a `Chờ tính giá` request across **3 product groups (`Túi màng đơn`, `Túi màng ghép`, `Cuộn màng ghép`)** and one print method. It locks the group and print chips after the first line. It captures the full user-visible technical specs (**Nhóm hàng, Kiểu túi, Kích thước, Cấu trúc màng / Chất liệu, Phụ kiện, Kiểu in, Trạng thái trục & Số màu, Tệp mẫu, Ghi chú**) or picks unpriced catalog products.
- `quote-workshop-pricing` lets Workshop Manager or Director review the Spec Cockpit and enter `Giá chưa VAT` + `MOQ`. Custom print variants share one price + MOQ, while single-film quotes price per item. The same step takes the cylinder unit price + quantity (`In trục` when `Chưa có trục`) or the plate fee (`In offset`). Saving moves the request to `Đã có giá` with a 15-day validity window. They can also reject the request with a reason.
- `quote-convert-to-order` lets Sales (own customers), Accountant, or Director convert an unexpired `Đã có giá` quote (`Chuyển thành đơn`). Conversion checks `Số lượng >= MOQ` per item and `Thương hiệu` when required. It creates brand-tagged custom products (`Tên sản phẩm - Thương hiệu`) in `Danh mục` and opens a draft `Đơn hàng`.
- `quote-history-and-scope` keeps rejected, expired, and cancelled requests under `Lịch sử`. Sales users see only their own customers. Warehouse (`Kho`) is refused.

## How to get to it (user POV)

- Open `Xin giá` (`/quotations`) from the sidebar right above `Đơn hàng`.
- Switch between `Chờ tính giá` (`quote-tab-pending`), `Đã có giá` (`quote-tab-priced`), and `Lịch sử` (`quote-tab-history`).
- Choose `Tạo xin giá` (`quote-create-open`) to open the `Tạo báo giá` drawer. The drawer holds clickable chip groups, the dimension strip, the 4-layer film structure bar + `Chất liệu` box, quantity + `+ Thêm dòng`, the variant list, the design frame, and the note box.
- Click any row in the 7-column list (`Ngày | Khách hàng | Nhóm hàng | Kiểu in | Sản phẩm | Hạn xin giá | Trạng thái`) to open the view drawer. The drawer holds the Spec Cockpit, the pricing inputs or 5-row price breakdown, rejection, editing, cancellation, 2-step conversion, `In`, and `Lịch sử sửa`.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Signed in as Sales (`0901000004`), Workshop Manager (`0901000005`), Accountant (`0901000002`), Director (`0901000003`), or Warehouse (`0901000001`).

- **Open quotations workspace and inspect sidebar order.** Open `/quotations` as Sales (`0901000004`). Confirm `Xin giá` sits right above `Đơn hàng` and that no `STT` column renders. Confirm `Túi NGCS` is omitted from the group chips. Run `node scripts/control-v3.mjs snapshot /quotations --phone 0901000004 --click quote-create-open`.
- **Create multi-variant custom quote, workshop price, enforce MOQ, and convert.** As Sales, fill `Khách hàng + Thương hiệu` and pick `Túi màng ghép`, the closure/feature chips, `In trục (Chưa có trục)`, the dimensions, and the film structure. Add two design variants that share the physical spec (`Gửi tính giá →`). Confirm `Túi NGCS` is excluded from `Xin giá` group options (and refused if requested). As Workshop Manager, inspect the Spec Cockpit (`Cấu trúc màng`, `Quy cách túi`, `Kích thước`) and enter the shared `Giá chưa VAT`, `MOQ`, and `Trục chưa VAT` (`✓ Duyệt giá`). As Sales, inspect the 5-row price breakdown and click `Chuyển thành đơn`. Verify a below-MOQ conversion refuses, then convert at `>= MOQ` and open the new draft `Đơn hàng`. That draft shows zero idle reminders and the inline 4 account chips + amount + `Lập phiếu thu`. Run `pnpm test:e2e tests/e2e/quotations.spec.ts -g "Q1 Xin giá"`.
- **Offset fee carry, rejection, cancellation, and refusals.** Verify the one-time offset plate fee converts on `Túi màng đơn`. Verify Workshop Manager rejection with a reason. Verify the Warehouse refusal (`Không có quyền`). Run `pnpm test:e2e tests/e2e/quotations.spec.ts -g "Q2 Offset"`.
- **Phone 390 entry and submit.** Open `/quotations` at `390×844` as Sales, confirm `Tạo xin giá` stays inside the viewport, fill one custom quote, and confirm `Gửi tính giá →` is enabled, fully visible, tappable, and posts `201` with no sideways overflow inside the drawer. Run `pnpm test:e2e tests/e2e/quotations.spec.ts -g "Q3 Mobile 390"`.
- **Proof.** Capture the create drawer, the list, the workshop pricing drawer, the conversion drawer, and the converted order PNG + ARIA artifacts under `test-results/evidence/quotations/`. Then verify the converted draft order link from `Lịch sử`.

## Gotchas

- `Túi NGCS` is excluded from `Xin giá` in both UI and API. Ready-to-order stocked bags already have catalog prices and enter `Đơn hàng` directly.
- Custom `Túi màng ghép` and `Cuộn màng ghép` lines within one quote must share identical physical specifications and vary only in print design variant. Their saved product names embed `Thương hiệu`.
- Duplicate product names matching active catalog products are refused when saving or converting.
