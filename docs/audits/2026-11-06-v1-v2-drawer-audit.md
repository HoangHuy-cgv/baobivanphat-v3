# Audit drawer v1 và v2, 2026-11-06

## 0. Nguồn

- v1: repo `HoangHuy-cgv/baobivanphat`, tag `v1-final`, commit `78880a2` ngày 2026-10-22. Bản đọc
  nằm ở `C:\Workspace\repos\work\baobivanphat-v1-audit`, chỉ đọc, không sửa.
- v2: repo `baobivanphat-v2`, nhánh `main`, commit `f0167cf` ngày 2026-11-01.
- v3 hiện tại: đối chiếu với [2026-11-06-drawer-audit.md](2026-11-06-drawer-audit.md).

Cả hai dùng drawer rộng `min(560px, 94vw)` (v1 `tokens/components.ts`, v2 cùng file). v3 đang dùng
520px, hẹp hơn 40px và đã làm vỡ nhãn ba thẻ tiền.

## 1. Kết luận ngắn

1. v1 và v2 không dùng một thân drawer chung cho mọi màn. Mỗi màn có một drawer riêng, một bộ khối
   riêng, một bộ nút riêng theo trạng thái. Đây là bằng chứng cho quy tắc Sếp đặt ra.
2. v1 tách **báo giá** và **đơn hàng** thành hai drawer. v2 gộp làm một, và đó là lúc drawer đơn
   phình từ 8 khối lên 10 khối, thêm chứng từ, giao hàng, trục in, mã sản phẩm.
3. v1 là bản gọn hơn cho màn bán hàng. v2 là bản đầy hơn nhưng có ích ở màn mua hàng vì thêm bảng
   dòng hàng. Không lấy nguyên một bản nào cho mọi màn.
4. v3 hiện tại là bản lai: lấy bảng số của v2 (nhận, sản xuất, giao, chốt) và mục trục in, bỏ phần
   thu tiền và ảnh mẫu của v1, thêm form tệp thiết kế, và không cắt theo trạng thái.
5. Layout dùng được ngay: đầu drawer đối tác + badge trạng thái + một nút in; thân theo khối của
   màn và trạng thái; chân một nút chính lấy từ ma trận trạng thái; rộng 560px.

## 2. Kiến trúc chung của v1 và v2

Cả hai chia drawer làm ba lớp.

| Lớp | v1 | v2 |
| :--- | :--- | :--- |
| Đầu | `DrawerViewTitle`: tên đối tác, badge trạng thái, `headerRight` cho một nút in | `DrawerEntityHeader`: đối tác, nhãn, mã, trạng thái, phụ trách |
| Thân | khối dựng tại chỗ, mỗi màn một kiểu | primitive dùng chung: `DrawerMetaBar`, `DrawerSection`, `PropertyList`, `MoneySummary` |
| Chân | `OrderDetailFooter` lấy action từ ma trận trạng thái, một primary theo trạng thái | nút viết tại chỗ theo từng drawer |

v1 có 20 file drawer, v2 có 29. v1 không có bộ primitive thân dùng chung; v2 có. v2 nhờ vậy nhất
quán hơn về hình thức nhưng dễ nhồi thêm khối vì thêm khối chỉ là thêm một `DrawerSection`.

## 3. Mỗi màn một drawer

| Màn | Drawer v1 | Drawer v2 |
| :--- | :--- | :--- |
| Báo giá | `QuotationViewDrawer` 262 dòng, 4 khối | gộp vào đơn hàng |
| Đơn hàng | `OrderDetailDrawer` 431 dòng, 8 khối | `OrderDetailDrawer` 502 dòng, 10 khối |
| Mua hàng | `PurchaseOrderViewDrawer` 352 dòng, 6 mục và ô nhận | `PurchaseOrderDrawer` 177 dòng, bảng dòng và 5 số tiền |
| Sản xuất | chỉ có drawer tạo lệnh | `ProductionDetailDrawer` 169 dòng, lệnh, công đoạn, vật tư |
| Kho | `InventoryDetailDrawer` 145 dòng, 7 dòng tồn | drawer tồn và điều chỉnh riêng |
| Tài chính | `CashTransactionViewDrawer` 135 dòng, số tiền nổi bật và 7 dòng | `FinanceOrderDrawer` 150 dòng, tiền, sản phẩm, phiếu thu |
| Catalog | `ProductViewDrawer` 234 dòng | `ProductViewDrawer` 134 dòng, property list |

Không màn nào dùng lại thân của màn khác. Chỉ phần khung là dùng chung.

## 4. Bán hàng, bản v1

### 4.1 Báo giá

`QuotationViewDrawer` có 4 khối.

- Đầu: mô tả hoặc khách, badge trạng thái, nút in phiếu báo giá.
- Thân: `QuotationSpecCockpit` (sản phẩm, quy cách, số lượng, đơn vị, trục in nếu có), rồi
  `QuotationPricingForm` cho người nhập giá hoặc `QuotationPriceBreakdown` khi đã có giá, ghi chú,
  lịch sử.
- Chân: gửi duyệt giá, duyệt giá, từ chối giá, sửa, xóa nháp, chuyển thành đơn.
- Không có phiếu thu, không có sản xuất, không có mua hàng, không có giao hàng.

Đây là drawer của người làm giá. Nó không phải drawer của đơn đã chốt.

### 4.2 Đơn hàng

`OrderDetailDrawer` có 8 khối.

1. Stepper 6 chặng, chỉ nhãn, không chi tiết chứng từ.
2. Meta: ngày hẹn giao hoặc ngày tạo, phụ trách, tuyến sản xuất, ghi chú.
3. Mặt hàng: mỗi dòng một hàng, mô tả, số lượng × đơn giá, thành tiền.
4. Ảnh mẫu 140px cạnh tóm tắt thanh toán: tổng, đã thu, còn phải thu.
5. Danh sách phiếu thu, nếu có.
6. Form lập phiếu thu, chỉ hiện khi người dùng có quyền thu và còn nợ.
7. Ô lý do hủy, chỉ hiện khi bấm Hủy đơn.
8. Lịch sử.

Chân drawer lấy action từ ma trận trạng thái (`drawerAllowedActions`): một primary theo trạng thái
(Chốt đơn, Thu cọc, Thu tất toán, Giao hàng, Lập lệnh sản xuất), các nút khác là secondary (In hợp
đồng, Duyệt sản xuất, Sửa, Hủy). Không có cờ boolean rải rác quyết định nút.

Điểm quan trọng: drawer đơn v1 **không** bày mã đơn mua, mã lệnh sản xuất, mã phiếu giao, hay chi
tiết công đoạn. Nó chỉ bày stepper như nhãn tiến trình. Tiền của màn bán hàng là phiếu thu, không
phải công nợ mua.

## 5. Bán hàng, bản v2

`OrderDetailDrawer` có 10 khối, gấp đôi bản báo giá v1.

1. Meta: ngày tạo, ngày giao, điều khoản, thu tiền.
2. Ghi nhận: nút Nhập hàng về, Giao hàng.
3. Ba số tiền: tổng, đã thu, còn phải thu.
4. Khóa số lượng: giải thích, ô từng dòng, tổng quyết toán.
5. Sản phẩm: thẻ rộng, nhóm, tuyến, kiểu in, kiểu túi, vòi, ngày giao, đơn giá, bốn số nhận, sản
   xuất, giao, còn.
6. Trục in: mã trục, số màu, vị trí, tiền, trạng thái làm.
7. Chứng từ: phiếu nhận, phiếu giao, lệnh sản xuất, phiếu mua, lô gửi in, hóa đơn.
8. Ghi chú.
9. Giao hàng: mã phiếu, ngày, số lượng, số ảnh.
10. Lịch sử.

Khối 7 và 9 là thông tin của màn khác. Khối 6 là tiền trục, có thể gộp vào tiền. Khối 5 có 12 nhãn
cho một dòng, gấp ba lần dòng hàng của v1.

v2 cũng bỏ ảnh mẫu và phiếu thu của v1. Nghĩa là v2 đổi chỗ thông tin bán hàng lấy thông tin vận
hành. Đó là hướng đi ngược với quy tắc mỗi màn một việc.

## 6. Mua hàng

v1 `PurchaseOrderViewDrawer`:

- Đầu: nhà cung cấp, badge trạng thái, nút in.
- Thân: loại hàng, số tiền, tiến độ nhận `đã nhận/target`, ngày đặt, người tạo, ghi chú, ô số lượng
  nhận.
- Chân: nhận một phần, nhận đủ.
- Không có khách bán, không có nhãn, không có sản xuất, không có giao hàng.

v2 `PurchaseOrderDrawer`:

- Đầu: nhà cung cấp, mã, trạng thái.
- Meta: ngày đặt, người lập, nguồn, mã đơn bán nếu có, VAT.
- Thân: liên hệ nhà cung cấp, bảng dòng hàng (mặt hàng, số lượng, đơn giá, đã nhận, còn), năm số
  tiền (đã đặt, thuế, tổng, đã trả, còn phải trả), câu nhắc sửa được hay không, ghi chú.
- Không có khách bán chi tiết, chỉ một mã đơn tham chiếu.

v2 mua hàng tốt hơn v1 ở bảng dòng hàng, nhưng năm số tiền là thừa. Màn mua cần tổng, đã trả, còn
phải trả. Thuế và tiền hàng chưa thuế là chi tiết của hóa đơn.

`DemandDrawer` của v2 lại lọt khách hàng và nhãn hiệu vào meta. Màn này chỉ cần mã đơn tham chiếu.
Đây là ví dụ lỗi cần chặn.

## 7. Sản xuất

v1 chỉ có drawer tạo lệnh. v2 `ProductionDetailDrawer` có 4 khối: meta (lệnh, trạng thái, tuyến, lô
vật tư), khối lệnh sản xuất lặp lại đúng bốn mục đó cộng phụ trách và hạn giao, công đoạn, vật tư đã
xuất. Không có tiền, không có giá bán, không có phiếu giao.

Lỗi của v2 là lặp meta trong thân. Bài học: meta chỉ nằm một chỗ, thân chỉ chứa cái meta không có.

## 8. Kho và tài chính

- Kho v1 có 7 dòng: đơn vị, nhóm, tồn đầu, nhập, xuất, tồn, đang đặt NCC. Chân có Điều chỉnh. Không
  tiền, không đơn hàng.
- Tài chính v1 đặt số tiền 22px lên đầu, rồi khoản mục, người nộp/nhận, tài khoản, tham chiếu, diễn
  giải, người lập, ngày lập. Không có dòng hàng.
- Tài chính v2 `FinanceOrderDrawer` có thêm sản phẩm và số đã giao. Số đã giao không phải việc của
  kế toán thu tiền; nó chỉ cần số tiền và phiếu thu.

## 9. Quy tắc rút ra

1. **Một màn một drawer.** Không dùng thân của màn khác, không bày chứng từ của màn khác.
2. **Một trạng thái một thân.** Khối của trạng thái khác bị ẩn, không disabled.
3. **Một primary.** Chân drawer lấy từ ma trận trạng thái và quyền, như `OrderDetailFooter` của v1.
4. **Chỉ tham chiếu.** Chứng từ liên quan chỉ hiện mã, không hiện chi tiết.
5. **Một từ vựng tiền cho mỗi màn.** Bán hàng dùng tổng, đã thu, còn phải thu. Mua hàng dùng tổng,
   đã trả, còn phải trả. Kho dùng số lượng. Sản xuất dùng số lượng.
6. **Form chỉ ở nơi có quyền hành động.** Phiếu thu, ô nhận hàng, ô khóa số lượng, ô lý do hủy đều
   theo trạng thái và quyền.
7. **Không lặp meta trong thân.** Lỗi của `ProductionDetailDrawer` v2.
8. **Lịch sử ở cuối, nhỏ.** Không phải khối chính.
9. **Rộng 560px.** Cả v1 và v2 dùng 560px.
10. **Đầu drawer đối tác và badge, một nút in.** In là hành động phụ, không phải primary.

## 10. Áp vào v3

| Màn | Việc | Người dùng | Tối thiểu | Ngoài phạm vi |
| :--- | :--- | :--- | :--- | :--- |
| Bán hàng nháp | Làm báo giá | Sales, kế toán | quy cách, dòng, đơn giá, ngày giao, tệp thiết kế | phiếu thu, mua, sản xuất, giao |
| Bán hàng đã chốt | Chốt và thu | Sales, kế toán, Director | dòng, tiền, khóa số lượng, phiếu thu | chứng từ mua, công đoạn, mã sản phẩm, tags |
| Mua hàng | Mua đúng nhu cầu | Mua, kế toán, kho | NCC, dòng, đã nhận, còn nhận, phải trả | khách bán, nhãn, sản xuất, giao |
| Sản xuất | Làm đúng lệnh | QLSX, kỹ thuật | lệnh, công đoạn, số lượng, vật tư xuất | tiền, giá bán, giao |
| Giao hàng | Giao đúng hàng | Kho, Sales | đơn tham chiếu, dòng, số giao, ảnh, người nhận | tiền, công đoạn, mua |
| Kho | Biết tồn | Thủ kho | mặt hàng, tồn đầu, nhập, xuất, tồn, đang đặt | tiền, đơn hàng |
| Tài chính | Ghi tiền | Kế toán, Director | số tiền, khoản mục, người nộp/nhận, tài khoản, tham chiếu | dòng hàng, công đoạn |
| Catalog | Sửa dữ liệu gốc | Director, QLSX | quy cách, mã, giá | giao dịch |

## 11. Đề xuất cho bán hàng v3

- Nháp: dùng bố cục báo giá v1. Quy cách, dòng, đơn giá, ngày giao, tệp thiết kế, nút Gửi/Chốt/Hủy.
- Đã chốt chưa khóa: dòng hàng gọn (mô tả, số lượng × đơn giá, thành tiền), tiền, khối khóa, nút Ghi
  khóa. Không tags, không nhận/sản xuất, không trục in, không chứng từ.
- Đã khóa: dòng hàng thêm đã giao và còn, tiền, nút Sửa/Hủy theo quyền. Không form.
- Hủy: lý do, ngày, lịch sử, chỉ đọc.
- Ảnh mẫu và phiếu thu: chờ module tiền và pipeline ảnh. Chưa bày.
- Lịch sử: gập ở cuối.

## 12. Việc tiếp theo

1. Sếp chốt brief bán hàng ở mục 11.
2. Em dựng lại prototype tối giản theo brief, không dựng từ bản v1 đầy đủ.
3. Chốt xong mới sửa hợp đồng, token, rồi build.
