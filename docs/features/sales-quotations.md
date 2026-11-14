# `Xin giá`: quotation request, workshop pricing, conversion

`Xin giá` (`/quotations`) is how a customer specification that has no price yet becomes something the workshop can quote and sales can sell. `Kinh doanh`, `Kế toán`, and `Giám đốc` raise a request with the full physical specification; `Quản lý xưởng` or `Giám đốc` enters the unit price, the minimum order quantity, and any tooling charge; then sales turns a priced, unexpired request into a catalog product and a draft `Đơn hàng`.

## Sub-features

- `quote-create-and-spec` creates a request across the three pouch-and-roll groups (`Túi màng đơn`, `Túi màng ghép`, `Cuộn màng ghép`), one print method, the physical chips (`Kiểu túi`, `Đóng miệng`, `Phụ kiện`, `Dập quai`, `Rãnh xé`, `Lỗ treo`, `Tem`), the dimensions (`Dài`, `Rộng`, `Đáy`, `Dày`), the film structure, `Số màu`, `SL đặt`, and a sample photo or note.
- `quote-create-refusals` keeps `Túi NGCS` out of the group chips, locks the group and print chips once the first line exists, and keeps `Gửi tính giá →` disabled until a customer and a line are present.
- `quote-workshop-pricing` shows the priced specification (customer, `Nhóm hàng`, `Cấu trúc màng`, `Quy cách túi`, `Kích thước`, `In ấn`) and takes `Giá chưa VAT:`, `SL tối thiểu:`, `Trục chưa VAT:` and `SL trục:` when the cylinders do not exist yet, or `Phí khuôn in:` for offset. `✓ Duyệt giá` saves it as `Đã có giá` with a 15-day validity.
- `quote-reject` takes a reason with `Từ chối` and moves the request to `Từ chối` under `Lịch sử`.
- `quote-convert-to-order` converts an unexpired `Đã có giá` request with `Chuyển thành đơn`, checks `Số lượng đặt:` against the quoted minimum for every line, asks for `Thương hiệu` on bulk single-film quotes, creates the catalog product, and opens the draft `Đơn hàng`.
- `quote-history-and-scope` keeps `Từ chối`, `Hết hạn`, `Đã hủy`, and `Đã chuyển đơn` requests under `Lịch sử`, and limits `Kinh doanh` to their own customers.
- `quote-drawer-history` shows `Lịch sử sửa (n)` inside the request drawer, one numbered entry per changed field.

## How to get to it (user POV)

- Open `Xin giá` (`/quotations`) from the sidebar, directly above `Đơn hàng`.
- Switch tabs `Chờ tính giá (n)` (`quote-tab-pending`), `Đã có giá (n)` (`quote-tab-priced`), and `Lịch sử (n)` (`quote-tab-history`); the number is the row count.
- Choose `Tạo xin giá` (`quote-create-open`) to open the `Tạo xin giá` drawer: a customer picker (`Chọn khách hàng…`), `Thương hiệu:`, the group chips, the style/closure/feature chips, the print chips, the dimension strip in `mm`, `Dày` in `mic`, the film structure, `Chất liệu:`, `Số màu:` in `màu`, `SL đặt:` in `túi`, `+ Thêm dòng`, the design frame (`Hình chụp mẫu`), a note, `Hủy bỏ`, and `Gửi tính giá →`.
- Click a row in the list (`Ngày | Khách hàng | Nhóm hàng | Kiểu in | Sản phẩm | Hạn xin giá | Trạng thái`) to open its drawer: the priced specification, the pricing inputs or the price breakdown, `Từ chối`, `Chuyển thành đơn`, `In`, and `Lịch sử sửa`.
- On a priced request, `Chuyển thành đơn` opens the conversion step with `Số lượng đặt` per line and `✓ Xác nhận chuyển đơn`.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Signed in as `Kinh doanh` (`0901000004`) to raise and convert, `Quản lý xưởng` (`0901000005`) or `Giám đốc` (`0901000003`) to price, and `Thủ kho` (`0901000001`) only to prove the refusal.
- At least one customer exists on `Danh mục` → `Đối tác`, because every request starts with a customer.

- **Open the workspace and the create drawer.** Open `/quotations` as `Kinh doanh` and choose `Tạo xin giá`. Run `node scripts/control-v3.mjs snapshot /quotations --phone 0901000004 --click quote-create-open`. The drawer shows the three group chips and no `Túi NGCS`, the chip rows, the dimension strip, the film bar, `SL đặt`, `+ Thêm dòng`, and `Gửi tính giá →`. There is no `STT` column in the list.
- **Custom multi-variant request, workshop price, minimum, and conversion.** Raise a laminated-pouch request with two design variants that share one physical specification, price it as `Quản lý xưởng`, convert it below the minimum to read the refusal, then convert it at or above the minimum and follow the link into the new draft order. Run `pnpm test:e2e tests/e2e/quotations.spec.ts -g "Q1 Xin giá"`.
- **Offset tooling, rejection, cancellation, and the warehouse refusal.** Carry a one-time offset plate fee on a single-film request, reject one request with a reason, cancel another, and open `/quotations` as `Thủ kho` to read `Không có quyền`. Run `pnpm test:e2e tests/e2e/quotations.spec.ts -g "Q2 Offset"`.
- **Phone 390.** Open `/quotations` at `390×844` as `Kinh doanh`, fill one request, and confirm `Gửi tính giá →` is visible and tappable inside the drawer with no sideways scroll. Run `pnpm test:e2e tests/e2e/quotations.spec.ts -g "Q3 Mobile 390"`.
- **Proof.** Keep the create drawer, the list, the pricing drawer, the conversion step, and the converted order PNG plus ARIA pair under `test-results/evidence/quotations/`; then reopen the converted request from `Lịch sử` and confirm `Đã chuyển đơn` and its linked order.

## Gotchas

- `Túi NGCS` never appears in the group chips: stocked spout pouches already carry a catalog price and go straight into `Đơn hàng`. A request that asks for one is refused.
- Custom `Túi màng ghép` and `Cuộn màng ghép` lines inside one request must share one identical physical specification and differ only in print design; the product names carry the `Thương hiệu`.
- A request is only convertible inside its 15-day validity and only above the quoted minimum per line; both refusals leave the request where it was.
- The tab counts are the row counts of that tab, so `Lịch sử (0)` on a fresh database is correct and not a failure.
- `Quản lý xưởng` can price and reject a request but cannot create, edit, convert, or cancel one; `Kinh doanh` sees only their own customers in the picker and in the list.
- A converted request stays readable in `Lịch sử` with its product code and order link, so the proof of a conversion is a reopened `Đã chuyển đơn` row, not the tab it just left.
