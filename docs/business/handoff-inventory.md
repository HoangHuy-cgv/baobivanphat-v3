# Handoff: Module Kho (`/inventory` & `/floor/inventory`)

Tài liệu bàn giao kiến trúc, nghiệp vụ và kế hoạch triển khai cho module Kho (`inventory`) tiếp nối sau khi module Mua hàng (`/purchase`) đã hoàn thành 100%.

---

## 1. Mục tiêu và phạm vi

Module Kho phục vụ hai giao diện chính:
1. **Desktop `/inventory`**: Dành cho Kế toán (`accountant`) và Giám đốc (`director`) để theo dõi tổng thể tồn kho, lịch sử thẻ kho, tạo và xác nhận phiếu xuất kho giao hàng (`PX`), duyệt phiếu kiểm kê điều chỉnh, và quản lý phế liệu.
2. **Mobile `/floor/inventory`**: Màn hình di động tinh gọn cho Thủ kho (`warehouse`) trên điện thoại để quét mã/nhập số lượng kiểm kê, lập nháp nhận hàng/trả hàng, và chụp ảnh chứng từ giao hàng đã ký gửi lên Cloudflare R2.

Quyền truy cập (`docs/business/roles.md`):
- `director`, `accountant`: Toàn quyền Desktop `/inventory` (duyệt kiểm kê, xác nhận phiếu giao hàng, xem thẻ kho).
- `warehouse`: Toàn quyền Mobile `/floor/inventory` (lập `count_draft`, `receipt_draft`, `delivery_draft` kèm ảnh). Không truy cập Desktop.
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

### 4 Tab chức năng trên Desktop

1. **Tab 1: Tồn kho (`Tồn kho`)**
   - Danh sách tồn kho gom nhóm theo Nguyên vật liệu (`material`) và Túi thành phẩm (`product`).
   - Các cột: `Tên vật tư / Sản phẩm`, `Nhóm`, `Đơn vị tính`, `Tồn hiện tại` (`.num`), `Số lượng khả dụng` (`.num`), `Trạng thái`.
   - Click dòng mở **Drawer Thẻ kho (`StockCardDrawer`)**: Liệt kê toàn bộ biến động `stock_ledger_entry` của mặt hàng theo thời gian mới nhất (Ngày giờ, Loại biến động `receipt`/`issue`/`production_in`/`adjustment`, Số chứng từ gốc, Biến động `+`/`-`, Số dư cuối).

2. **Tab 2: Giao hàng & Xuất kho (`Giao hàng`)**
   - Quản lý các phiếu xuất kho giao hàng (`delivery`: `PX`).
   - Cột: `Khách hàng`, `Đơn hàng`, `Ngày tạo`, `Số lượng giao`, `Trạng thái` (`delivery_draft`, `delivery_done`, `cancel`), `Ảnh chứng từ`.
   - Click dòng mở **Drawer Phiếu giao hàng (`DeliveryViewDrawer`)**:
     + Hiển thị chi tiết các dòng giao, số lượng đã giao, người lập.
     + Xem trước ảnh chứng từ giao hàng ký nhận từ R2.
     + Nút in phiếu giao hàng tích hợp qua `onPrint` trên `Drawer.tsx`.
   - Action tạo phiếu giao hàng từ đơn hàng sẵn sàng giao (`Chờ giao` thoả mãn `Gate 2` và thanh toán).

3. **Tab 3: Kiểm kê (`Kiểm kê`)**
   - Danh sách các đợt kiểm kê nháp (`count_draft`) do Thủ kho gửi lên từ điện thoại.
   - Cột: `Mặt hàng`, `Tồn sổ sách`, `Thực kiểm`, `Chênh lệch` (`+`/`-`), `Thủ kho kiểm`, `Ngày kiểm`.
   - Kế toán / Giám đốc click duyệt (`Duyệt điều chỉnh`): Tự động ghi nhận một dòng `adjustment` vào `stock_ledger_entry` với số lượng chênh lệch có ký tự âm/dương và lưu lý do điều chỉnh.

4. **Tab 4: Phế liệu (`Phế liệu`)**
   - Theo dõi khối lượng phế liệu màng nhựa / biên túi thu hồi (`scrap`) tính bằng `kg`.
   - Nút hành động `[ Xuất bán phế liệu ]`: Tạo phiếu điều chỉnh giảm tồn phế liệu đồng thời liên kết tạo phiếu thu tiền mặt `PT` (`scrap_sale`) vào sổ quỹ.

---

## 3. Cấu trúc Mobile Micro-page (`/floor/inventory`)

Giao diện tối ưu hóa cho màn hình cảm ứng điện thoại (viewport width 390px - 430px):
- Thao tác nhanh với các nút bấm to, thân thiện với găng tay bảo hộ.
- Các tác vụ chính:
  1. **Chụp ảnh chứng từ giao hàng**: Cho phép chọn file / mở camera chụp phiếu giao hàng có chữ ký khách hàng, nén kiểm tra dung lượng `<= 5 MiB` và upload lên `/api/inventory/photos`.
  2. **Kiểm kê nhanh**: Chọn vị trí kệ / mặt hàng, nhập số lượng đếm thực tế, bấm gửi lưu `count_draft`.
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

## 5. Danh sách việc cần phối hợp với Backend Dev Agent

Frontend agent sẽ lập giao diện và gọi các API sau. Nhờ user chuyển yêu cầu cho Backend Dev Agent xây dựng hoặc hoàn thiện:
1. **Schema & Models**:
   - Hoàn thiện bảng `delivery` (`PX`) và `delivery_line` (lưu trữ mã phiếu, `sales_order_id`, `state`, `proof_photo_key`, `signed_by`).
   - Guard điều kiện giao hàng: `prepaid` và `postpaid` yêu cầu thanh toán đủ (`400 delivery_unpaid`), `credit` cho giao trước.
   - Guard không âm kho: Mọi giao dịch xuất kho hoặc điều chỉnh không được để tồn kho âm (`400 negative_stock`).
2. **API Endpoints**:
   - `GET /api/inventory/stock`: Danh sách tồn kho hiện tại (kèm khả dụng và phân loại).
   - `GET /api/inventory/stock/:id/ledger`: Lịch sử thẻ kho của một mặt hàng.
   - `GET /api/inventory/deliveries`: Danh sách phiếu xuất kho giao hàng.
   - `POST /api/inventory/deliveries`: Tạo phiếu xuất kho mới (kèm upload ảnh chứng từ R2).
   - `POST /api/inventory/counts/approve`: Duyệt phiếu kiểm kê nháp tạo dòng `adjustment`.
   - `POST /api/inventory/scrap/sell`: Xuất bán phế liệu kết hợp phiếu thu.

---

## 6. Tiêu chí nghiệm thu hoàn thành (Done Criteria)

- `pnpm check` chạy cục bộ đạt Exit 0 (vượt qua tất cả 12 gate).
- File kiểm thử E2E (dành cho inventory) kiểm tra đầy đủ quyền truy cập, các tab chức năng, mở thẻ kho, lập phiếu xuất kho và duyệt kiểm kê đạt Exit 0.
- Bằng chứng hình ảnh (.png) được chụp rõ nét dưới `.audit/evidence/` ở độ phân giải 1920×1080 và 390×844 cho mobile.
