# Roles & Permissions (Vai trò & Phân quyền Hệ thống)

Tài liệu này đặc tả mô hình phân quyền hành vi người dùng, ma trận phân quyền thực tế cho 7 vai trò tại xưởng Bao bì Vạn Phát và các quy tắc giao diện điện thoại.

Cấu trúc tuân theo chuẩn Lauren Tan (`pstack`): **Roles → Explicit Permission Matrix → Constraints → Refusals**.

---

## 1. 7 Vai trò Thực tế tại Xưởng (User Roles)

Hệ thống không có tài khoản `admin` chung chung. Giám đốc (`director`) là người giữ thẩm quyền cao nhất.

| Vai trò (`role`) | Tên tiếng Việt | Phạm vi nghiệp vụ | Thiết bị chính |
| :--- | :--- | :--- | :--- |
| `director` | **Giám đốc** | Kiểm soát toàn diện kinh doanh, tài chính, duyệt ngoại lệ công nợ, duyệt chi hoàn cọc, duyệt hủy đơn. | Máy tính (Desktop) |
| `workshop_manager` | **Quản đốc xưởng** | Quản lý tiến độ sản xuất, tạo Lệnh sản xuất (`SX`), phân bổ máy, thiết lập BOM và quy cách túi. | Máy tính (Desktop) |
| `accountant` | **Kế toán** | Quản lý thu chi (Phiếu Thu `PT`, Phiếu Chi `PC`), theo dõi công nợ, mua vật tư nhập kho (`PO`, `PN`), quản lý giá bán. | Máy tính (Desktop) |
| `sales` | **Kinh doanh** | Quản lý khách hàng của mình, tạo báo giá nháp (`draft`), tải lên file thiết kế, theo dõi chốt đơn. | Máy tính (Desktop) |
| `warehouse` | **Thủ kho** | Đếm và lập phiếu nhập kho (`PN`), phiếu xuất kho (`PX`), giao nhận túi đi in lụa Thanh Tùng. | Điện thoại (Phone) |
| `technician` | **Thợ kỹ thuật** | Vận hành máy thổi, máy cắt; nhận thẻ công đoạn, báo cáo sản lượng thực tế và phế liệu. | Điện thoại (Phone) |
| `worker` | **Công nhân** | Thao tác đơn giản trên điện thoại; màn hình cá nhân (`me`); nhận lương qua Phiếu Chi `PC` lương. | Điện thoại (Phone) |

---

## 2. Ma trận Phân quyền Hành động Thực tế (Explicit Action Matrix)

Áp dụng chuẩn Role Permissions của ERPNext: Phân quyền minh thị (`yes`, `scoped`, `no`) theo từng hành động cụ thể, **không dùng cơ chế kế thừa thứ bậc số học (rank ladder) tự động**:

| Hành động nghiệp vụ | Giám đốc | Quản đốc | Kế toán | Kinh doanh | Thủ kho | Thợ máy | Công nhân |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Tạo / sửa báo giá nháp | yes | yes | yes | yes | no | no | no |
| Tạo / sửa khách hàng | yes | no | no | yes | no | no | no |
| Vô hiệu hóa đối tác / sản phẩm | yes | no | no | no | no | no | no |
| Tạo / sửa nhà cung cấp / vật tư | yes | no | yes | no | no | no | no |
| Thiết lập sản phẩm, BOM, quy cách | yes | yes | yes | no | no | no | no |
| Nhập / duyệt đơn giá bán trên đơn | yes | yes | yes | no | no | no | no |
| Đính kèm / thay thế file thiết kế | yes | yes | yes | yes | yes | yes | no |
| Sửa đơn hàng đã chốt (chưa có SX/PO) | yes | yes | yes | no | no | no | no |
| Hủy đơn hàng đã chốt (`sale`) | yes | no | no | no | no | no | no |
| Đổi chế độ thanh toán khách (`prepaid` ↔ `postpaid`) | yes | no | no | no | no | no | no |
| Lập Phiếu Thu (`PT`) | yes | no | yes | draft only | no | no | no |
| Duyệt / ghi sổ Phiếu Thu (`PT`) | yes | no | yes | no | no | no | no |
| Lập / duyệt Phiếu Chi (`PC`) thường | yes | no | yes | no | no | no | no |
| Lập Phiếu Chi hoàn cọc (`customer_refund`) | yes | no | yes | no | no | no | no |
| Duyệt Phiếu Chi hoàn cọc (`customer_refund`) | yes | no | no | no | no | no | no |
| Tạo đơn mua hàng (`PO`) | yes | no | yes | no | no | no | no |
| Lập nháp phiếu nhập kho PN / xuất trả NCC | yes | no | yes | no | yes | no | no |
| Ghi sổ phiếu nhập kho PN / xuất trả NCC | yes | no | yes | no | no | no | no |
| Giao nhận túi xưởng in lụa Thanh Tùng | yes | no | yes | no | yes | no | no |
| Tạo Lệnh sản xuất (`SX`) | yes | yes | no | no | no | no | no |
| Nhận thẻ / Báo cáo sản lượng máy | yes | yes | no | no | no | yes | no |
| Lập nháp phiếu giao hàng (`PX`) | yes | no | yes | yes | yes | no | no |
| Xác nhận xuất giao hàng (`PX`) | yes | no | yes | yes | no | no | no |
| Xem đơn hàng & giá của khách | yes | yes | yes | own | no | no | no |
| Xem giá nhập NCC & công nợ phải trả | yes | no | yes | no | no | no | no |
| Tạo, sửa vai trò, cho thôi việc nhân viên | yes | yes | yes | no | no | no | no |

---

## 3. Quy tắc Vận hành & Thiết bị Điện thoại

### 3.1 Quy tắc Phân vai Nhân viên
* Mỗi nhân viên mang **đúng 1 vai trò**. Nghiêm cấm gán 2 vai trò đồng thời trên một tài khoản (`400 second_role`).
* Số điện thoại đăng nhập là duy nhất. Khi nghỉ việc, tài khoản chuyển sang `inactive` và bị khóa tức thì.
* Ghế Giám đốc (`director`) không thể được gán hoặc chuyển giao từ giao diện web (`400 director_not_assignable`).

### 3.2 Giao diện Điện thoại (Mobile Floor Constraints)
* Ba vai trò xưởng (`warehouse`, `technician`, `worker`) thao tác 100% trên giao diện điện thoại:
  * `warehouse`: Giao diện Kho (quét/đếm nhập kho, lập phiếu giao hàng, ghi nhận túi đi in lụa).
  * `technician`: Giao diện Thẻ công đoạn (xem lệnh máy của mình, nhập sản lượng hoàn thành, báo phế liệu).
  * `worker`: Giao diện Cá nhân (`me`).
* Khi mất mạng tại xưởng: Thiết bị lưu hàng đợi cục bộ (Local Offline Queue) và tự động đồng bộ khi có mạng trở lại.

---

## 4. Danh mục Mã lỗi Từ chối (Refusal Cases Summary)

| Mã lỗi HTTP | Tên lỗi | Nguyên nhân từ chối |
| :--- | :--- | :--- |
| `403` | `no_permission` | Người dùng thực hiện hành động nằm ngoài ma trận quyền hạn. |
| `400` | `second_role` | Gán nhiều hơn một vai trò cho một nhân viên. |
| `409` | `duplicate_phone` | Số điện thoại đã được đăng ký bởi nhân viên khác. |
| `400` | `director_not_assignable` | Cố ý gán vai trò Giám đốc từ màn hình quản trị nhân sự. |
