# Audit danh sách → drawer, 2026-11-06

Nguồn: chỉ đạo của Sếp ngày 2026-11-06 (bổ sung cho phiếu 8a/8b), policy hiện hành ở
[src/modules/AGENTS.md §5](../../src/modules/AGENTS.md#5-ui-baseline-policy-partner-baseline),
và code đang chạy. Đây là audit trước khi sửa, không phải bản thiết kế cuối.

## 1. Yêu cầu đang chốt

1. Danh sách là bảng để quét nhanh: định danh, trạng thái nếu có, và ba số tiền — tổng, đã thu, còn phải thu.
2. Drawer view là nơi xem chi tiết: bảng dòng hàng, hình ảnh, bảng thuế.
3. Header và body của drawer theo cùng một khuôn với catalog drawer view.
4. Ba loại drawer view, create, edit dùng chung một format trong toàn app.
5. Phải có design token hoặc policy layout từ danh sách đến drawer, kèm kiểm tra máy, để agent không tự sáng tạo.
6. Code drawer cũ phải được dọn trước khi thay.

## 2. Bề mặt hiện có

12 lần mở `Drawer`, 6 màn, 6 loại bản ghi:

| Màn | Danh sách | Drawer | view | create | edit |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Bán hàng | 6 cột | chi tiết + tạo | có | có | **không** |
| Sản phẩm | 5 cột | xem + sửa + tạo | có | có | có |
| Vật tư | 5 cột | xem + sửa + tạo | có | có | có |
| Đối tác | 5 cột | xem + sửa + tạo | có | có | có |
| Trục in | 5 cột | xem + sửa + tạo | có | có | có |
| Nhân viên | 6 cột | xem + sửa + tạo | có | có | có |

Sales là màn duy nhất thiếu mode sửa, dù API sửa đã có (`sales-intent.ts` dòng 34–45,
`service/update.ts` 298 dòng) và luật sửa tầng 1 đã có ở `flow.md §1.1`.

## 3. Phát hiện

### 3.1 Danh sách chưa đủ để quét

- Bảng bán hàng chỉ có 6 cột: STT, Khách hàng, Nhãn hàng, Trạng thái, Tổng cần thanh toán,
  Còn phải thu (`OrderTable.tsx` dòng 30–36). Thiếu **Đã thu**, nên không đủ ba số tiền mà Sếp yêu cầu.
- Ba bảng tiền không có đơn vị "đ" (`OrderTable.tsx` 66–71; `OrderDrawer.tsx` 169–178), trong khi
  giá bán ở catalog có "đ" (`product/Drawers.tsx` 71–73). Cùng một loại số, hai cách viết.
- Trạng thái bán hàng là chữ thường (`OrderTable.tsx` 63–65); đối tác và nhân viên dùng
  `status-badge` không viền (`partner/Drawers.tsx` 38–40, `EmployeeViewDrawer.tsx` 18–25).
  Policy §5.2 nói badge, code không viền.
- Độ rộng cột STT 56px được viết lại bằng inline style ở cả 5 bảng; mỗi bảng tự đặt độ rộng cột.

### 3.2 Đầu drawer mỗi nơi một kiểu

- `Drawer` chỉ nhận `title: string` (`platform/views/Drawer.tsx` 5–14, 42–47). Không có chỗ cho
  dòng meta, trạng thái, mã.
- Sales nhồi ba thứ vào một chuỗi: `khách · nhãn · trạng thái` (`SalesPage.tsx` 180–185).
- 5 drawer khác lấy tên ngắn làm tiêu đề; trục in lấy mã khắc (`print-tool/Page.tsx` 53) — ngoại lệ
  hợp lệ theo §5.1.
- 4/5 drawer lặp lại định danh ngay dòng đầu body: sản phẩm (tiêu đề + "Tên sản phẩm"), vật tư,
  đối tác ("Tên ngắn"), trục in ("Mã trục"). Riêng nhân viên thì tiêu đề là tên ngắn, body là tên pháp lý.

### 3.3 Thân drawer không cùng một khuôn

- Chỉ sales dùng tiêu đề mục: 7 mục (`OrderDrawer.tsx` 115–232) cộng mục khóa (`OrderLockSection.tsx` 23–24).
  5 drawer khác phẳng, không tiêu đề mục.
- Sales có 3 form nằm giữa thân: nhập giá (81–97), khóa từng dòng (`OrderLockSection.tsx` 31–55),
  đính kèm tệp (217–223). Các drawer khác không có form trong body view.
- Hai container cho form: `drawer-form__body` (sản phẩm, vật tư, đối tác, trục in, sales tạo) và
  `drawer-view__body` (nhân viên tạo/sửa, `employee/Drawers.tsx` 15, 69).
- Ba kiểu wrapper form: `partner-drawer-form` (4 form), `<Form>` trần (nhân viên 2, sales 3).
- `EmployeeManageDrawer` lồng một `.drawer-view` trong `.drawer-view` (`employee/Drawers.tsx` 111–112
  gọi `EmployeeViewDrawer` 6).
- Đơn một dòng đang hiện 29 nhãn, "Chưa có giá" ba lần, và 4 dòng trục in toàn 0 đ.

### 3.4 Chân drawer hai layout, ba biến thể

- Căn phải một mình: sản phẩm, vật tư, trục in. Căn hai bên: đối tác, nhân viên, sales.
- Sales có hai nút primary cạnh nhau (`OrderActions.tsx` 29, 34). Policy "một hành động chính" không có.
- Nút Hủy hai style: `button--ghost` (product, `Form.tsx` 28–31) và `button--secondary`
  (employee, `Drawers.tsx` 42). Nhãn Sửa ba kiểu: "Sửa", "Sửa thông số", "Đổi vai trò".
- Footer sales nằm ngoài component chi tiết, mount riêng ở `SalesPage.tsx` 272, nên không thể
  tái dùng cho mode sửa.

### 3.5 Ba mode chưa có hợp đồng

- view ↔ edit đổi tại chỗ và giữ tiêu đề (product/Page.tsx 60–75) — đúng hướng, nhưng mỗi màn tự viết.
- create là drawer riêng, mở từ toolbar; sales tạo đơn cũng vậy.
- `OrderCreate` không xóa state khi đóng (`OrderCreate.tsx` 24): mở lại còn dòng của lần trước.

### 3.6 Không có token layout

- `theme.css` 3–62 chỉ có màu, chữ, bóng; không có token cho chiều rộng, padding, khoảng cách.
- `kit.css` viết cứng: panel 520px (224), header 18px 24px (242), body 24px (298), gap 20px (301),
  section 12px (307), footer 16px 24px (363), cột nhãn 140px (328), tiêu đề mục 11px (319).
- `catalog.css` tự định nghĩa `.drawer-header__meta` (323) mà không TSX nào dùng, và
  `.partner-drawer-form` (296) đặt tên lệch khỏi kit.
- CSS chết: `.partner-form` (12), `.drawer-panel .partner-form` (25), `.drawer-header__meta` (323),
  `.unlock-panel` (306), `.form-group` + `.form-group__label` (389, 395).
- Style của `ChangeLog` (`catalog-history`) nằm trong `sales.css` 90–104, không nằm trong kit,
  dù component thuộc platform.
- Lịch sử sửa in khóa thô `unit_price`, `delivery_date` trong `<code>` mà không có nhãn Việt
  (`ChangeLog.tsx` 10), trái §S10.

### 3.7 Kiểm tra máy chưa bắt được gì

`check-ui-kit.mjs` neo 17 selector (dòng 20–43). Nó không kiểm: mode view/create/edit, thứ tự nút,
số nút primary, cột tiền của bảng, token layout, tiêu đề mục, hay việc lặp định danh.
Vì vậy agent có thể thêm một kiểu drawer mới mà cổng vẫn xanh.

### 3.8 Khoảng trống so với yêu cầu mới

- **Hình ảnh:** không có trường ảnh sản phẩm (`catalog/schema.ts` 113–124); `platform/schema.ts` 9
  chỉ có `user.image` cho đăng nhập. Chưa có nguồn ảnh, chưa có nơi tải lên.
- **Bảng thuế:** VAT cố định 8 % (`money.md §6`), đơn lưu `vatRate`; số liệu đủ để tính
  (goods, tool, orderTotal) nhưng chưa có bảng, chưa chốt cột.
- **Bảng dòng hàng:** hiện là card (`OrderDrawer.tsx` 31–77), chưa phải bảng.
- **Thanh toán:** danh sách thiếu Đã thu; drawer hiện ba dòng thường.

### 3.9 Rủi ro khi mở mode sửa

`removeMissing` dựng ledger bằng ba mảng rỗng (`update.ts` 197), nên điều kiện chặn "dòng đã nhận,
đã sản xuất, đã giao thì không được xóa" không bao giờ chạy. `flow.md §1.1` yêu cầu phải chặn.
Mode sửa mở ra sẽ để lộ lỗi này; phải sửa cùng đợt, kèm test từ chối.

## 4. Dọn trước khi sửa

| Việc | File | Dòng | Cách xử lý |
| :--- | :--- | ---: | :--- |
| Drawer chi tiết cũ | `sales/views/OrderDrawer.tsx` | 235 | xóa |
| Chân drawer cũ | `sales/views/OrderActions.tsx` | 55 | xóa |
| Khối khóa cũ | `sales/views/OrderLockSection.tsx` | 75 | xóa |
| Drawer tạo cũ | `sales/views/OrderCreate.tsx` | 124 | viết lại, reset state |
| Bảng bán hàng | `sales/views/OrderTable.tsx` | 79 | thêm Đã thu, bỏ inline style |
| CSS sales | `sales/views/sales.css` | 104 | bỏ phần card/meta/facts; chuyển `catalog-history` về kit |
| Prop chết | 4 view drawer (sản phẩm, vật tư, đối tác, trục in) | — | bỏ `onClose` không dùng |
| Vỏ lồng | `employee/Drawers.tsx` 111–112 | — | bỏ lớp `.drawer-view` lồng |
| CSS chết | `catalog.css` 12, 25, 306, 323, 389 | 5 khối | xóa |
| Fetch history thủ công | `SalesPage.tsx` 80–106 | 27 | chuyển vào loader của drawer |

Tổng xóa thẳng: 365 dòng ở 3 file drawer cũ; 104 dòng sales.css được rút; 5 khối CSS chết;
4 prop chết; 1 vỏ lồng.

## 5. Khung policy và token đề xuất

Chờ Sếp chốt ba câu ở mục 6 rồi mới viết thành luật chữ.

**Danh sách.** Một bảng quét nhanh gồm: STT; cột định danh (tên ngắn); cột trạng thái nếu bảng có
trạng thái; ba cột tiền bắt buộc đi cùng nhau (tổng, đã thu, còn phải thu), căn phải, có "đ",
cùng một độ rộng. Không mã hệ thống trên bảng, trừ mã khắc trục in.

**Drawer.** Một khung duy nhất, ba mode:

- Header: tiêu đề = tên ngắn; một dòng meta tùy chọn (mã · trạng thái · phụ trách).
- View: property list + bảng dữ liệu + ảnh nếu có; không lặp lại tiêu đề; không form.
- Create: tiêu đề "Thêm <bản ghi>"; body form; chân Hủy + Tạo.
- Edit: tiêu đề giữ nguyên; body form; chân Hủy + Lưu.
- Chân: tối đa một primary; hành động phá hủy nằm bên trái, không bao giờ là primary.

**Token** (đặt ở `theme.css`, kit dùng lại): chiều rộng drawer, padding đầu/thân/chân,
khoảng cách khối và mục, cột nhãn, độ rộng cột tiền và cột STT.

**Kiểm tra:** mở rộng `check-ui-kit.mjs` để bắt buộc ba mode, thứ tự nút, số primary, cột tiền,
và cấm số px layout viết cứng trong views CSS.

## 6. Bốn chỗ đã chốt ngày 2026-11-06

1. Ảnh: **hoãn**. Drawer chỉ hiện tên tệp thiết kế; pipeline tải/đọc ảnh R2 làm phiếu riêng.
2. Bảng thuế: **4 dòng** — Tiền hàng (chưa VAT), Phí trục, Thuế VAT 8 %, Tổng cộng.
3. Sửa: **có mode sửa**; đơn nháp theo quyền `create_or_edit_draft`, đơn đã chốt chỉ Director và
   quản lý xưởng sửa tầng 1, bắt buộc lý do, mỗi lần lưu một dòng lịch sử.
4. Hợp đồng layout: một policy chung cho danh sách và drawer, ba mode, token, kiểm tra máy
   ([ui-list-drawer-contract.md](../designs/ui-list-drawer-contract.md)).

Bốn dòng quyết định: `v3-list-drawer-contract-2026-11-06`, `v3-sales-drawer-image-deferred-2026-11-06`,
`v3-sales-tax-table-2026-11-06`, `v3-sales-edit-tier1-2026-11-06`.

## 7. Kết luận số

- 6 màn, 12 drawer, 5/6 có đủ ba mode; sales thiếu sửa.
- 1/6 drawer có tiêu đề mục (7 mục); 4/6 lặp định danh; 2 layout chân; 2 style nút Hủy; 3 nhãn cho hành động sửa.
- 0 token layout, 0 kiểm tra mode trong cổng.
- 365 dòng drawer cũ xóa thẳng, 5 khối CSS chết, 4 prop chết, 1 vỏ lồng, 1 state không reset.
