# Handoff: Module Kho (`/inventory` & `/floor/inventory`)

Tài liệu bàn giao kiến trúc, nghiệp vụ và kế hoạch triển khai cho module Kho (`inventory`) tiếp nối sau khi module Mua hàng (`/purchase`) đã hoàn thành 100%.

---

## 1. Mục tiêu và phạm vi

Module Kho phục vụ hai giao diện chính:
1. **Desktop `/inventory`** (chưa dựng, hiện là stub Stage 1): Dành cho Kế toán (`accountant`) và Giám đốc (`director`) để theo dõi tồn kho theo từng kho, xem thẻ kho và điều chỉnh tồn trực tiếp. Phiếu xuất kho giao hàng (`PX`) và xuất bán phế liệu chưa dựng.
2. **Mobile `/floor/inventory`** (chưa dựng): Màn hình di động tinh gọn cho Thủ kho (`warehouse`) trên điện thoại để quét mã/nhập số lượng kiểm kê, lập nháp nhận hàng/trả hàng, và chụp ảnh chứng từ giao hàng đã ký gửi lên Cloudflare R2.

Quyền truy cập (`docs/business/roles.md`):
- `director`, `accountant`: Toàn quyền Desktop `/inventory` (xem tồn kho, xem thẻ kho, điều chỉnh tồn).
- `warehouse`: Mobile `/floor/inventory` khi màn hình này được dựng. Không truy cập Desktop.
- `sales`, `workshop_manager`: Bị từ chối truy cập (`403` screen refusal).

---

## 2. Cấu trúc Desktop Hub (`/inventory`)

Tuân thủ nghiêm ngặt Luật 6 (100% Peer layout parity với `/sales`, `/catalog`, `/purchase`):
- Single-row toolbar: `.catalog-toolbar` (Tab chuyển đổi bên trái, thanh tìm kiếm/bộ lọc bên phải).
- Cấu trúc bảng chuẩn:
  ```html
  <section className="catalog-section">
    <div className="catalog-table-wrap table-wrap--scroll">
      <table className="catalog-table">
        ...
      </table>
    </div>
  </section>
  ```
- Tuyệt đối không dùng custom card bọc ngoài, không custom table wrap riêng, không padding/border thừa.

### Dữ liệu tồn kho

Hợp đồng API là `docs/tech/inventory-api.md`. Tồn kho được ghi theo **mặt hàng × kho** (`van_phat` hoặc `blowing_machine`); hai đơn vị độc lập hoàn toàn, không bao giờ cộng gộp, và không có bút toán chuyển kho giữa hai đơn vị. Máy thổi nhập hạt nhựa và phụ gia, thổi ra màng và bán màng đó; máy thổi không bao giờ mua màng. Túi NGCS luôn bán từ kho Vạn Phát.

### 4 Tab chức năng trên Desktop

1. **Tab 1: Tồn kho (`Tồn kho`)**
   - Mỗi dòng là một mặt hàng trong một kho. Nhóm (`group`) là giá trị suy ra, không lưu: kho `blowing_machine` → `blowing_machine`; ngược lại sản phẩm có `productGroup = 'tui_ngcs'` → `pouch_ngcs`; còn lại → `material`. Phế liệu nằm trong nhóm `material`, không có nhóm hay kho phế liệu riêng.
   - Các cột: `Tên vật tư / Sản phẩm`, `Nhóm`, `Đơn vị tính`, `Tồn đầu kỳ` (`.num`), `Nhập trong kỳ` (`.num`), `Xuất trong kỳ` (`.num`), `Tồn hiện tại` (`.num`), `Hàng đang về` (`.num`), `Đơn giá vốn` (`.num`), `Giá trị tồn` (`.num`), `Định mức tối thiểu` (`.num`), `Trạng thái`.
   - Sắp xếp hai tầng: dòng còn tồn (`closingQuantity > 0`) lên trước, mỗi tầng sắp theo `name`; dòng tồn bằng 0 hoặc âm xuống dưới và không bao giờ bị ẩn. Ô tìm kiếm lọc theo `name` hoặc `code` trong cả hai tầng.
   - Trạng thái: `out_of_stock` khi tồn `<= 0`; `low_stock` khi mặt hàng có `minStock` và tồn `<= minStock`; còn lại `in_stock`. `minStock` lấy từ `material.min_stock` hoặc `product.min_stock`, có thể trống.
   - `unitPrice` và `closingValue` để trống (`null`) khi mặt hàng chưa có lần nhập nào có đơn giá; không hiển thị số 0 giả.
   - Click dòng mở **Drawer Thẻ kho (`StockCardDrawer`)**: gọi `GET /api/inventory/stock-card/:itemId?warehouse=...` và liệt kê biến động của đúng mặt hàng trong đúng kho, mới nhất trước (Ngày giờ, Loại biến động, Số chứng từ gốc, Biến động `+`/`-`, Số dư cuối). `move` là enum đầy đủ của sổ kho, không ẩn loại biến động nào.

2. **Tab 2: Giao hàng & Xuất kho (`Giao hàng`)**
   - Lát cắt kế tiếp của module. Chưa dựng. Khi dựng: quản lý các phiếu xuất kho giao hàng (`delivery`: `PX`), cột `Khách hàng`, `Đơn hàng`, `Ngày tạo`, `Số lượng giao`, `Trạng thái` (`delivery_draft`, `delivery_done`, `cancel`), `Ảnh chứng từ`; drawer chi tiết có nút in qua `onPrint` của `Drawer.tsx`.
   - Chưa có bảng `delivery`/`delivery_line` và chưa có endpoint nào cho `PX`. Đây là lát cắt kế tiếp, xem `docs/BACKLOG.md`; luật khoá giao hàng khi còn `IN` chưa xong trong `supply.md` §3 không đổi.

3. **Tab 3: Kiểm kê (`Kiểm kê`)**
   - Kế toán hoặc Giám đốc nhập số lượng thực kiểm trực tiếp trên `/inventory` và gọi `POST /api/inventory/adjust` (`record_stock_adjustment`). Không có bước nháp kiểm kê trên điện thoại và không có bước chờ duyệt.
   - Mỗi lần điều chỉnh ghi đúng một dòng `adjustment` vào `stock_ledger_entry` với chênh lệch có dấu, kèm mã `KK-YYMM-NNN`; giá không đổi.
   - Lệch bằng 0 bị từ chối (`400 no_change`); số lượng thực kiểm âm bị từ chối (`400 invalid_quantity`). Kiểm kê vẫn là tuỳ chọn, không theo lịch, và không chặn ngày nào.

4. **Tab 4: Phế liệu (`Phế liệu`)**
   - Phế liệu không phải một kho hay một nhóm tồn riêng. Một lần cân phế liệu ghi dòng `scrap_in` bằng kg cho một vật tư phế liệu, và dòng đó nằm trong nhóm `material`.
   - Chức năng xuất bán phế liệu (điều chỉnh giảm tồn + phiếu thu `PT` `scrap_sale`) chưa dựng.

---

## 3. Cấu trúc Mobile Micro-page (`/floor/inventory`, chưa dựng)

Giao diện tối ưu hóa cho màn hình cảm ứng điện thoại (viewport width 390px - 430px):
- Thao tác nhanh với các nút bấm to, thân thiện với găng tay bảo hộ.
- Các tác vụ dự kiến:
  1. **Chụp ảnh chứng từ giao hàng**: Cho phép chọn file / mở camera chụp phiếu giao hàng có chữ ký khách hàng, nén kiểm tra dung lượng `<= 5 MiB` và upload lên `/api/inventory/photos`.
  2. **Kiểm kê nhanh**: Chọn vị trí kệ / mặt hàng, nhập số lượng đếm thực tế, gửi lưu nháp chờ duyệt. Chưa dựng, và chưa phải điều kiện trước của `POST /api/inventory/adjust`.
  3. **Nháp nhận hàng / Trả hàng**: Dành cho thủ kho ghi nhận số lượng cuộn thực nhận từ nhà xe để Kế toán duyệt chính thức trên Desktop.

---

## 4. Các luật UI và kiến trúc bắt buộc (Enforced Laws)

Bất kỳ vi phạm nào đều bị đánh trượt tự động (FAIL) theo `AGENTS.md`:
1. **Short-name only (`name`)**: Hiển thị tên ngắn gọn trong bảng và Drawer (không hiển thị mã thô `PX-`, `PN-`, `SP-`, `DT-`).
2. **Column header alignment parity**: Cột chữ căn trái, cột số căn phải (`.num`), cột trạng thái căn giữa.
3. **Shared borderless Drawer print icon**: Dùng prop `onPrint` của `Drawer.tsx` để render nút máy in 32×32px trong `.drawer-header__actions`. Không tự chế nút in trong `status` hay body.
4. **Bảng thanh toán & tổng tiền (`order-pay`)**: Đồng bộ kích thước font chữ 14px, `row-gap: 8px`, `column-gap: 20px`, phân cấp `weight: 400` dòng chi tiết và `weight: 600` dòng tổng cộng.
5. **Định dạng ngày thông minh**: Dùng `formatSmartDate()` (`dd/MM` trong cùng năm, `dd/MM/yyyy` nếu khác năm).
6. **Zero custom table wrappers**: Dùng `.catalog-section > .catalog-table-wrap.table-wrap--scroll > .catalog-table`.
7. **Single action path**: Không tạo nút trùng lặp ở cả toolbar và row cho cùng một mục đích.

---

## 5. Backend đã có cho `/api/inventory`

Hợp đồng đầy đủ ở `docs/tech/inventory-api.md`. Ba endpoint đã chạy:

1. `GET /api/inventory/stock-balance?period=month|week|today|all&group=material|pouch_ngcs|blowing_machine&search=`
   — tồn đầu kỳ, nhập, xuất, tồn hiện tại, hàng đang về, đơn giá vốn bình quân, giá trị tồn, trạng thái, định mức tối thiểu; một dòng cho mỗi mặt hàng × kho.
2. `GET /api/inventory/stock-card/:itemId?from&to&warehouse`
   — sổ kho bất biến của một mặt hàng trong một kho, mới nhất trước, kèm số dư chạy.
3. `POST /api/inventory/adjust`
   — điều chỉnh trực tiếp: `{ itemId, warehouse, actualQuantity, note? }`, cấp mã `KK-YYMM-NNN`, ghi đúng một dòng `adjustment`.

Chưa dựng (không có endpoint, không có bảng):
- Phiếu xuất kho giao hàng `PX` (`delivery`, `delivery_line`) và guard thanh toán trước khi giao (`400 delivery_unpaid`).
- Xuất bán phế liệu (`POST /api/inventory/scrap/sell`): điều chỉnh giảm tồn + phiếu thu `PT` `scrap_sale`.
- Phiếu giao hàng `PX` là lát cắt kế tiếp, xem `docs/BACKLOG.md`; luật khoá giao hàng khi còn `IN` chưa xong trong `supply.md` §3 không đổi.

---

## 6. Tiêu chí nghiệm thu hoàn thành (Done Criteria)

- `pnpm check` chạy cục bộ đạt Exit 0.
- Hợp đồng `docs/tech/inventory-api.md` khớp với code đã ghi.
- Chưa có màn hình nào được mount, nên lát cắt này không có bằng chứng E2E: không tuyên bố E2E cho `/inventory`. Bằng chứng là service test của module và log `pnpm check`.
