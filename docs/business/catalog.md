# Catalog (Danh mục Chủ: Đối tác, Hàng hóa, BOM & Trục in)

Tài liệu này đặc tả mô hình miền (Domain Model), quy tắc dữ liệu danh mục chủ mà toàn bộ ứng dụng trỏ vào.

Cấu trúc tuân theo chuẩn Lauren Tan (`pstack`): **Data Shapes → Invariants & Business Rules → Refusals → Verification**.

---

## 1. Đối tác (`partner` — `DT-NNNNN`)

Mỗi đối tác là một thực thể duy nhất trong hệ thống, có thể mang vai trò khách hàng (`customer`), nhà cung cấp (`supplier`), hoặc cả hai (`both`).

### 1.1 Cấu trúc Dữ liệu Header

| Trường dữ liệu | Bắt buộc | Quy tắc & Ý nghĩa |
| :--- | :--- | :--- |
| `code` | Có | Định dạng `DT-NNNNN` (5 chữ số). Sinh tự động, không bao giờ sửa. |
| `name` | Có | Tên gọi ngắn nội bộ, tối đa 200 ký tự. Duy nhất sau khi chuẩn hóa khoảng trắng và chữ hoa/thường. |
| `full_name` | Không | Tên pháp nhân đầy đủ dùng trên hóa đơn, hợp đồng (fallback về `name`). |
| `tax_code` | Không | Mã số thuế doanh nghiệp. |
| `role` | Có | Một hoặc cả hai: `customer`, `supplier`. |
| `customer_payment_mode` | Nếu là khách | `prepaid` (mặc định) hoặc `postpaid`. **Chỉ Giám đốc (`director`) được phép đổi chế độ thanh toán giữa prepaid và postpaid**. |
| `assigned_salesperson` | Không | Nhân viên kinh doanh phụ trách khách hàng. |
| `supplier_kind` | Nếu là NCC | `material` (vật tư màng/hạt/phụ kiện) hoặc `silk` (gia công in lụa Thanh Tùng). |
| `supplier_payment_mode` | Nếu là NCC | `prepaid` hoặc `postpaid` (`silk` luôn là `postpaid`). |
| `status` | Có | `active` (đang hoạt động) hoặc `inactive` (vô hiệu hóa). Không xóa cứng dòng. |

### 1.2 Quy tắc Bất biến Đối tác (Partner Invariants)
1. **Độc lập hai chiều công nợ**: `customer_payment_mode` và `supplier_payment_mode` hoạt động độc lập; công nợ phải thu và công nợ phải trả không bao giờ tự động bù trừ.
2. **Linh hoạt phân quyền**: Giám đốc có quyền tạo hoặc chuyển đổi một đối tác thành cả hai vai trò (`both`) trong 1 thao tác.
3. **Lưu vết thay đổi**: Mọi thay đổi trường dữ liệu đều tự động ghi một dòng vào `change_log`.

---

## 2. Hàng hóa (`product` — `SP-NNNNN`) & Vật tư (`material` — `NVL-NNNNN`)

### 2.1 Quy tắc Nhập Tên & Chuẩn hóa
* **Giữ nguyên định dạng chữ (Case-preservation)**: Giữ nguyên cách gõ của người dùng để bảo toàn các từ viết tắt chuyên ngành (`PE`, `HDPE`, `OPP`, `PA`, `MPET`, `TNHH`, `CP`) và tên thương hiệu (`Ds Cosmetic`, `PET K560 12mic`). Tuyệt đối không tự động ép về Title Case.
* **Chống trùng lặp tên**: Hệ thống lưu trường `folded_key` (tên đã xóa khoảng trắng thừa và chuyển về chữ thường). Nếu lưu một tên có `folded_key` đã tồn tại -> Từ chối với `409 duplicate_name`.

### 2.2 Định mức Vật tư Đơn nhất (`bom`)
* **1 BOM hiện hành duy nhất**: Mỗi sản phẩm duy trì một định mức BOM hiện hành duy nhất (`product_component`).
* **Sửa trực tiếp có lưu vết**: Khi thay đổi công thức màng hoặc phụ kiện, hệ thống cập nhật trực tiếp BOM và ghi lịch sử vào `change_log` (không tạo ra các phiên bản immutable rườm rà `v1, v2, v3`).
* **Snapshot trên đơn hàng**: Khi Đơn bán hàng (`sales_order`) hoặc Lệnh sản xuất (`work_order`) được chốt, hệ thống snapshot nguyên vẹn BOM tại thời điểm đó vào chứng từ, đảm bảo việc sửa BOM sau này không làm sai lệch đơn hàng cũ.
* **Điều kiện bắt buộc BOM**: Chỉ các sản phẩm có gia công tại xưởng (`in_house`, `laminated_roll`, `tui_ngcs`, `combine`, hoặc `trading` có `tag`) mới bắt buộc có BOM khi chốt đơn. Hàng thương mại mua đi bán lại không cần BOM.

---

## 3. Trục in Ống đồng (`print_tool` — `TRUC-NNNNN`)

Trục in ống đồng phục vụ cho công nghệ in ống đồng (`rotogravure`) của các dòng túi ghép màng và cuộn ghép màng.

### 3.1 Cấu trúc Dữ liệu
* `code`: Định dạng `TRUC-NNNNN` hoặc mã ký hiệu trục in chấp nhận ký tự `[A-Z0-9_-]`. Có thể điều chỉnh lại mã nếu gõ nhầm.
* `product_name`: Tên sản phẩm/mẫu mã in trên trục (cho phép trùng nhau vì nhiều bộ trục có thể in cùng một sản phẩm).
* `customer_id`: Khách hàng sở hữu thiết kế trục in.
* `circumference_mm`: Chu vi trục in (bước in).
* `colors_count`: Số màu in (số cây trục trong bộ).
* `current_location`: Vị trí lưu kho trục hiện tại (tại xưởng Vạn Phát hoặc tại các nhà cung cấp in màng đối tác).

### 3.2 Quy tắc Kinh tế Trục in
* Tiền trục in là chi phí cứng khách hàng phải thanh toán 100% trước khi đặt hàng khắc trục.
* Trục in thuộc sở hữu của khách hàng, xưởng chỉ giữ hộ hoặc điều chuyển giữa các nhà cung cấp màng in.

---

## 4. Ma trận Quy cách Túi (Pouch Spec Matrix)

| Kiểu túi (`pouch_style`) | Kiểu hàn lưng (`seal_type`) | Khóa miệng (`closure`) | Phụ kiện / Tiện ích (`features`) |
| :--- | :--- | :--- | :--- |
| `three_side_seal` (3 biên) | `none` | `open`, `zipper`, `spout` | `tear_notch`, `hang_hole`, `tag` |
| `stand_up_pouch` (Đáy đứng) | `none` | `open`, `zipper`, `spout` | `tear_notch`, `hang_hole`, `tag` |
| `side_gusset` (Xếp hông) | `back_center`, `back_offset` | `open`, `spout` | `tear_notch`, `handle` |
| `four_side_seal` (4 biên) | `none` | `open` | `tear_notch`, `tag` |
| `flat_bottom` (Đáy bằng) | `none` | `open`, `zipper`, `slider` | `tear_notch`, `handle`, `tag` |

---

## 5. Danh mục Mã lỗi Từ chối (Refusal Cases Summary)

| Mã lỗi HTTP | Tên lỗi | Nguyên nhân từ chối |
| :--- | :--- | :--- |
| `409` | `duplicate_name` | Tên đối tác, sản phẩm hoặc vật tư đã tồn tại trong hệ thống. |
| `400` | `invalid_partner_role` | Tạo đối tác không có vai trò nào (`customer` hoặc `supplier`). |
| `403` | `no_permission_postpaid` | Nhân viên không phải Giám đốc cố tình cấp chế độ trả sau `postpaid` cho khách. |
| `400` | `missing_bom` | Chốt đơn hàng sản xuất nhưng sản phẩm chưa được thiết lập BOM. |
| `400` | `invalid_tool_code` | Mã trục in chứa ký tự không hợp lệ ngoài `[A-Z0-9_-]`. |
