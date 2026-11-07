# Order Flow (Đơn hàng, Sản xuất & Giao hàng)

Tài liệu này đặc tả mô hình miền (Domain Model), máy trạng thái (State Machine) và các quy tắc bất biến cho ba chứng từ cốt lõi: Đơn bán hàng (`sales_order` — `DH`), Lệnh sản xuất (`work_order` — `SX`) và Phiếu giao hàng (`delivery_note` — `PX`). 

Cấu trúc tuân theo chuẩn Lauren Tan (`pstack`): **State Machine → Invariants → Refusals → Verification**.

---

## 1. Đơn Bán hàng (`sales_order` — `DH`)

Đơn bán hàng là gốc sinh ra công nợ phải thu, lệnh mua vật tư (`PO`), lệnh sản xuất (`SX`) và phiếu in lụa (`IN`).

### 1.1 State Machine (Máy trạng thái)

| Trạng thái (`state`) | Nhãn UI | Ý nghĩa nghiệp vụ |
| :--- | :--- | :--- |
| `draft` | Báo giá nháp | Kinh doanh (`sales`) hoặc Kế toán tạo; có thể chưa có đơn giá hoặc chưa gắn file thiết kế. |
| `sale` | Đã chốt | Khách đã đồng ý báo giá, đơn giá hợp lệ, mở công nợ phải thu (`order_receivable`). |
| `cancel` | Đã hủy | Trạng thái kết thúc. Không thể sửa hay phục hồi. Mã `DH` không bao giờ tái sử dụng. |

**Bảng chuyển dịch trạng thái hợp lệ**:

| Từ trạng thái | Sự kiện / Hành động | Sang trạng thái | Điều kiện chuyển dịch |
| :--- | :--- | :--- | :--- |
| `draft` | `CONFIRM_ORDER` | `sale` | Vượt qua cổng kiểm tra chốt đơn (Confirm Gate). |
| `draft` | `CANCEL_DRAFT` | `cancel` | Người dùng chủ động hủy báo giá nháp. |
| `sale` | `CANCEL_SALE` | `cancel` | Chỉ Giám đốc (`director`) được phép hủy khi chưa có chứng từ con nào đang chạy. |

*Mọi chuyển dịch khác đều là bất khả thi (Invalid Transitions).*

### 1.2 Confirm Gate (Cổng kiểm tra chốt đơn)

Chuyển từ `draft` sang `sale` bắt buộc phải thỏa mãn tất cả điều kiện sau (nếu vi phạm, hệ thống từ chối ngay lập tức):

1. **Khách hàng hợp lệ**: Đối tác phải mang role `customer` và đang ở trạng thái `active` (nếu không: `400 invalid_customer`).
2. **Không rỗng**: Đơn hàng phải có ít nhất 1 dòng hàng hóa (nếu không: `400 empty_order`).
3. **Có đơn giá**: Mọi dòng hàng hóa phải có `unit_price > 0` (nếu không: `400 line_missing_price`).
4. **Hàng hóa bán được & Có định mức BOM**:
   * Sản phẩm phải ở trạng thái `active`.
   * Sản phẩm thuộc diện sản xuất/gia công (`in_house`, `laminated_roll`, `tui_ngcs`, `combine`, hoặc `trading` có `tag`) **bắt buộc phải có định mức BOM** (nếu không: `400 product_not_saleable`).
   * Sản phẩm thương mại mua đứt bán đoạn không qua xưởng (`single_film_pouch`, `trading` không tag) không yêu cầu BOM.
5. **Thương hiệu túi có sẵn**: Dòng sản phẩm `tui_ngcs` hoặc `single_film_pouch` bắt buộc phải có thông tin thương hiệu in ấn `brand` (nếu không: `400 missing_brand`).
6. **Đồng nhất quy cách tuyến đường**: Dòng `laminated_pouch` phải có tuyến gia công (`route`) và toàn bộ các dòng trong 1 đơn hàng phải chung 1 tuyến (nếu không: `400 missing_route` hoặc `400 mixed_route`).
7. **File thiết kế in ấn**:
   * Đơn in mới (`new_print`) hoặc in sửa (`reprint_edit`) bắt buộc phải đính kèm file thiết kế `design_file_key` trên dòng (nếu không: `400 missing_design_file`).
   * Đơn in lại (`reprint`): Nếu chưa đính kèm file mới, hệ thống tự động kế thừa file từ đơn hàng hoàn thành gần nhất của sản phẩm đó. Nếu lịch sử không có file: từ chối với `409 reprint_lock_unresolved`.

### 1.3 Quy tắc sửa đổi Đơn hàng đã chốt (`sale`)

1. **Trước khi có chứng từ con (`PO`, `SX`, `IN`)**: Giám đốc, Quản đốc hoặc Kế toán được phép sửa trực tiếp thông tin đơn hàng và số lượng, kèm lý do ghi vào `change_log`.
2. **Sau khi đã phát sinh chứng từ con**: Khóa cứng toàn bộ các dòng liên quan (`400 line_locked_by_child`). Nếu muốn sửa số lượng hoặc hủy, Giám đốc phải hủy các chứng từ con trước theo thứ tự mới nhất -> cũ nhất, sau đó mới hủy hoặc sửa đơn hàng.

### 1.4 Công thức Tính toán & Hai Cổng Đặt cọc (Payment Gates)

* **Sản lượng quyết toán (`settled_qty`)**:
  $$\text{settled\_qty} = \begin{cases} \text{produced\_qty} & \text{nếu } \text{produced\_qty} > 0 \\ \text{ordered\_qty} & \text{ngược lại} \end{cases}$$
* **Tổng tiền cần thanh toán (`amount_to_collect`)**: Tính tự động theo sản lượng quyết toán $\sum (\text{settled\_qty} \times \text{unit\_price}) + \text{tool\_cost} + \text{VAT}$.
* **Công nợ còn phải thu (`order_receivable`)**:
  $$\text{order\_receivable} = \max(0, \text{amount\_to_collect} - \text{order\_paid})$$

**Quy tắc Hai Cổng Đặt cọc (Prepaid Gates)**:
1. **Gate 1 (Cho phép chạy mua vật tư PO / Lệnh SX / In lụa)**:
   * Nếu khách hàng là `prepaid`: Bắt buộc $\text{order\_paid} \ge 50\% \text{ tiền túi}$.
   * **Đặc thù trục in ống đồng**: Nếu đơn có phát sinh trục in mẫu mới, bắt buộc **100% tiền trục in** phải được thanh toán trước khi đặt khắc trục (`400 print_tool_unpaid`).
   * Nếu khách hàng là `postpaid`: Tự do kích hoạt PO/SX mà không bị chặn bởi Gate 1.
2. **Gate 2 (Cho phép xuất kho giao hàng PX hoặc ép phụ kiện cuối)**:
   * Nếu khách hàng là `prepaid`: Bắt buộc $\text{order\_receivable} == 0$ (thu đủ 100% tiền hàng trước khi hàng rời xưởng).
   * Nếu khách hàng là `postpaid`: Cho phép xuất hàng mà không bị chặn bởi Gate 2.

### 1.5 Cờ tính toán hoàn thành (Computed Flags)

Hệ thống không lưu cờ trạng thái "đang xử lý", mà tự động tính:
* `full = true`: Khi tổng số lượng đã giao $\ge \text{settled\_qty}$.
* `completed = true`: Khi đơn hàng đã giao đủ (`full === true`) **VÀ** công nợ bằng 0 (`order_receivable === 0`).

---

## 2. Lệnh Sản xuất (`work_order` — `SX`)

Mỗi lệnh sản xuất bao trùm một dòng hàng hóa cần gia công tại xưởng.

### 2.1 Nguồn gốc Lệnh sản xuất (`origin`)

Có đúng 2 nguồn gốc:
1. `sales`: Sinh ra từ một dòng đơn bán hàng (`sales_order_line_id`). Sau khi qua Gate 1, thợ chạy máy và xuất thành phẩm giao cho khách.
2. `stock`: Lệnh sản xuất trữ kho do Quản đốc lập (áp dụng riêng cho `tui_ngcs`). Xuất vật tư màng/hạt -> Thổi/cắt thành túi trắng -> Nhập kho trữ sẵn chờ khách đặt.

### 2.2 State Machine (Máy trạng thái)

| Trạng thái (`state`) | Ý nghĩa nghiệp vụ |
| :--- | :--- |
| `draft` | Quản đốc tạo lệnh, gán định mức vật tư từ BOM, phân bổ máy thổi/máy cắt. |
| `confirmed` | Lệnh đã duyệt, sẵn sàng xuất vật tư tại kho. |
| `in_progress` | Thợ đã nhận lệnh, máy đang chạy. |
| `completed` | Thợ báo cáo sản lượng hoàn thành thực tế (`produced_qty`). |
| `cancel` | Lệnh bị hủy (chỉ hủy khi chưa xuất kho tiêu hao vật tư). |

---

## 3. Phiếu Giao hàng (`delivery_note` — `PX`)

Phiếu giao hàng ghi nhận thành phẩm rời xưởng giao đến tay khách hàng và trừ tồn kho thành phẩm.

### 3.1 State Machine (Máy trạng thái)

| Trạng thái (`state`) | Ý nghĩa nghiệp vụ |
| :--- | :--- |
| `draft` | Thủ kho hoặc Kế toán lập phiếu nháp, chọn các dòng đơn hàng cần giao. |
| `posted` | Xuất hàng thực tế. Hệ thống ghi sổ kho trừ thành phẩm và ghi nhận sản lượng đã giao trên đơn hàng. |
| `cancel` | Hủy phiếu (chỉ khi hàng chưa rời cổng, hoàn nguyên tồn kho). |

### 3.2 Hàng trả lại (`is_return = true`)

* Khi khách hàng trả lại hàng (lỗi quy cách, giao thừa): Thủ kho lập phiếu giao hàng có cờ `is_return = true` tham chiếu đến đơn hàng gốc.
* Phiếu trả hàng ghi nhận nhập lại kho thành phẩm lỗi/thu hồi, tự động giảm số lượng đã giao trên đơn hàng và giảm trừ công nợ phải thu của khách hàng mà không cần hủy toàn bộ đơn bán hàng gốc.

---

## 4. Danh mục Mã lỗi Từ chối (Refusal Cases Summary)

| Mã lỗi HTTP | Tên lỗi | Nguyên nhân từ chối |
| :--- | :--- | :--- |
| `400` | `invalid_customer` | Khách hàng không tồn tại hoặc đã bị vô hiệu hóa (`inactive`). |
| `400` | `empty_order` | Đơn hàng không có dòng sản phẩm nào. |
| `400` | `line_missing_price` | Dòng hàng hóa chưa có đơn giá bán (`unit_price`). |
| `400` | `product_not_saleable` | Sản phẩm sản xuất nhưng không có định mức BOM. |
| `400` | `missing_brand` | Đơn hàng túi có sẵn thiếu tên thương hiệu in ấn. |
| `400` | `missing_route` / `mixed_route` | Thiếu tuyến hoặc đơn hàng có nhiều tuyến gia công khác nhau. |
| `400` | `missing_design_file` | Đơn hàng in mới thiếu file thiết kế đính kèm. |
| `409` | `reprint_lock_unresolved` | Đơn in lại không tìm thấy file thiết kế cũ trong lịch sử để kế thừa. |
| `400` | `print_tool_unpaid` | Đơn có trục in nhưng chưa thanh toán đủ 100% tiền trục trước khi làm trục. |
| `400` | `gate1_prepaid_unpaid` | Khách trả trước nhưng chưa nộp đủ 50% cọc trước khi sản xuất/mua hàng. |
| `400` | `gate2_receivable_unpaid` | Khách trả trước nhưng còn nợ tiền trước khi giao hàng. |
| `400` | `line_locked_by_child` | Cố ý sửa dòng đơn hàng khi đã có Lệnh SX hoặc Phiếu in con đang chạy. |
