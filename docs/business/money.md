# Money & Cash Vouchers (Phân hệ Thu Chi & Quản lý Dòng tiền)

Tài liệu này đặc tả mô hình miền (Domain Model), cấu trúc chứng từ thu chi (`cash_voucher` — Phiếu Thu `PT` & Phiếu Chi `PC`), cơ chế phân bổ thanh toán theo chuẩn **ERPNext Payment Entry + Payment Entry Reference**, và hạch toán lãi lỗ máy thổi.

---

## 1. Mô hình Chứng từ Thu Chi (`cash_voucher` — `PT` / `PC`)

Áp dụng chuẩn ERPNext Payment Entry:
* Bảng cha `cash_voucher` lưu thông tin giao dịch tổng thể (Số tiền, Loại chứng từ, Đối tác, Tài khoản nguồn, Chiều hạch toán).
* Bảng con `cash_voucher_line` lưu chi tiết phân bổ thanh toán cho từng đơn hàng hoặc hóa đơn nhà cung cấp (`allocated_amount`).

### 1.1 Cấu trúc Dữ liệu Header (`cash_voucher`)

| Trường dữ liệu | Kiểu dữ liệu | Quy tắc & Ý nghĩa |
| :--- | :--- | :--- |
| `code` | `string` | Mã chứng từ duy nhất theo định dạng `PT-YYMM-NNN` (Phiếu Thu) hoặc `PC-YYMM-NNN` (Phiếu Chi). Không tái sử dụng mã. |
| `kind` | `enum` | Chiều dòng tiền: `receive` (Thu tiền vào) hoặc `pay` (Chi tiền ra). |
| `category` | `enum` | Mục đích thu chi: `customer_payment` (khách trả tiền), `customer_advance` (khách cọc), `customer_refund` (hoàn cọc cho khách), `supplier_payment` (trả tiền NCC vật tư/in lụa), `operational_expense` (chi phí điện nước, bảo trì xưởng), `salary` (lương thợ). |
| `partner_id` | `uuid` | Khách hàng hoặc Nhà cung cấp liên quan (bắt buộc với các loại thanh toán đối tác). |
| `account` | `enum` | Tài khoản nguồn tiền: `cash` (Tiền mặt tại quỹ xưởng) hoặc `bank` (Tài khoản ngân hàng Vietcombank/ACB). |
| `unit` | `enum` | Chiều hạch toán lợi nhuận: `van_phat` (Chung toàn xưởng) hoặc `blowing_machine` (Tổ máy thổi). |
| `amount` | `number` | Tổng số tiền phát sinh trên chứng từ ($\text{amount} > 0$). |
| `state` | `enum` | Trạng thái chứng từ: `draft` \| `posted` \| `cancel`. |
| `note` | `string` | Diễn giải nội dung thu/chi. |

### 1.2 Dòng Phân bổ Chứng từ (`cash_voucher_line`)

Mỗi dòng phân bổ ghi nhận một phần tiền được cấn trừ vào một chứng từ cụ thể:
* `cash_voucher_id`: Khóa ngoại trỏ về phiếu thu/chi cha.
* `reference_type`: Loại chứng từ tham chiếu (`sales_order`, `purchase_order`, `receipt`, `print_job`).
* `reference_id`: ID của chứng từ tham chiếu.
* `allocated_amount`: Số tiền phân bổ cho chứng từ này ($\text{allocated\_amount} > 0$).

**Quy tắc bảo toàn phân bổ (Allocation Invariant)**:
$$\sum \text{allocated\_amount} \le \text{amount}$$
Khoản tiền thu trước chưa phân bổ hết gọi là **tiền trả trước** (`unallocated_amount`):
$$\text{unallocated\_amount} = \text{amount} - \sum \text{allocated\_amount}$$
Khoản này được lưu trực tiếp trên Phiếu Thu `PT` và có thể phân bổ dần cho các đơn hàng tương lai của khách mà **không cần tạo bảng ví ảo (wallet)**.

---

## 2. State Machine & Quy trình Duyệt (Posting Workflow)

Quy trình phê duyệt chứng từ theo nguyên tắc 1 bước khi người tạo có đủ thẩm quyền:

```
[Nhân viên tạo phiếu]
         │
         ├───> Sales tạo PT ───────────────> draft (Chờ Kế toán hoặc Giám đốc duyệt)
         │
         ├───> Kế toán tạo PT / PC thường ──> posted (Ghi nhận tức thì vào sổ quỹ)
         │
         ├───> Kế toán tạo PC hoàn cọc ─────> draft (Bắt buộc Giám đốc duyệt)
         │
         └───> Giám đốc tạo mọi PT / PC ────> posted (Ghi nhận tức thì)
```

**Bảng chuyển dịch trạng thái hợp lệ**:

| Từ trạng thái | Sự kiện / Hành động | Sang trạng thái | Thẩm quyền thực hiện |
| :--- | :--- | :--- | :--- |
| `draft` | `APPROVE_VOUCHER` | `posted` | Kế toán duyệt PT của Sales; Giám đốc duyệt PC hoàn cọc. |
| `draft` | `CANCEL_DRAFT` | `cancel` | Người tạo hoặc Kế toán/Giám đốc hủy phiếu nháp. |
| `posted` | `CANCEL_POSTED` | `cancel` | Chỉ Giám đốc hoặc Kế toán được hủy phiếu đã ghi sổ (kèm lý do ghi vào `change_log`). |

*Không dùng phiếu chi đảo hay số âm để sửa sai. Sửa sai bằng cách chuyển trạng thái sang `cancel` và lập phiếu mới.*

---

## 3. Hai Cổng Đặt cọc & Trục in (Deposit Gates & Print Tool Rules)

### 3.1 Quy tắc Thu tiền Trục in (100% Cylinder Upfront)
* Trục in ống đồng (`print_tool`) là chi phí cố định khắc ngoài, không thể thu hồi.
* **Quy tắc cứng**: Với các đơn hàng có dòng sản phẩm in mới (`new_print`): Khách hàng bắt buộc phải thanh toán **100% tiền trục in** (bằng dòng phân bổ trên PT hoặc tiền cọc tương ứng) thì xưởng mới cho phép mua/đặt khắc trục in.

### 3.2 Gate 1: Cổng Bắt đầu Sản xuất / Mua hàng
* **Khách hàng Trả trước (`prepaid`)**:
  * Đơn hàng chỉ được phép kích hoạt mua vật tư (`PO`) và Lệnh sản xuất (`SX`) khi:
    $$\text{order\_paid} \ge 50\% \times \text{tiền bao bì} + 100\% \times \text{tiền trục in (nếu có)}$$
  * Nếu chưa đủ: Hệ thống từ chối với `400 gate1_prepaid_unpaid`.
* **Khách hàng Trả sau (`postpaid`)**:
  * Bỏ qua Gate 1, cho phép tạo PO và SX ngay sau khi chốt đơn `sale`.

### 3.3 Gate 2: Cổng Giao hàng (Delivery Gate)
* **Khách hàng Trả trước (`prepaid`)**:
  * Bắt buộc công nợ đơn hàng phải bằng 0 trước khi xuất kho giao hàng:
    $$\text{order\_receivable} == 0$$
  * Nếu còn nợ: Hệ thống từ chối xác nhận Phiếu giao hàng `PX` với `400 gate2_receivable_unpaid`.
* **Khách hàng Trả sau (`postpaid`)**:
  * Bỏ qua Gate 2, cho phép xuất giao hàng và theo dõi công nợ sau.

---

## 4. Xử lý Cọc khi Hủy đơn (Cancelled Order Deposit)

Nếu đơn hàng đã chốt và khách đã đặt cọc (đã lập `PT`), nhưng sau đó đơn hàng bị hủy (`cancel`):
1. **Giải phóng phân bổ**: Dòng phân bổ `cash_voucher_line` trỏ đến đơn hàng đó được giải phóng.
2. **Lựa chọn 1 (Mặc định)**: Khoản cọc trở thành `unallocated_amount` trên Phiếu Thu `PT` gốc, tiếp tục nằm trong hệ thống để cấn trừ vào các đơn hàng sau của khách hàng đó.
3. **Lựa chọn 2 (Hoàn tiền mặt/ngân hàng)**: Kế toán lập Phiếu Chi `PC` loại `customer_refund`, Giám đốc phê duyệt -> Số tiền được chi trả lại cho khách và tất toán trên hệ thống.

---

## 5. Thanh toán Gia công In lụa Thanh Tùng

* Đối tác Thanh Tùng là nhà cung cấp dịch vụ in lụa trả sau (`postpaid`).
* **Khoản phải trả cho cơ sở Thanh Tùng**:
  $$\text{payable\_amount} = \text{returned\_qty} \times \text{silk\_unit\_price}$$
  *(Chỉ tính tiền trên số lượng túi in đạt tiêu chuẩn trả về xưởng).*
* **Túi hỏng (`damaged_qty`)**:
  * Vạn Phát ghi nhận vào chi phí hao hụt sản xuất (`damaged_writeoff`).
  * Không cấn trừ tiền vỏ túi vào công nợ in của Thanh Tùng.
* **Thanh toán**: Kế toán lập Phiếu Chi `PC` loại `supplier_payment`, chọn các phiếu in lụa `IN` đã hoàn thành trên bảng con `cash_voucher_line`.

---

## 6. Hạch toán Chiều Lãi Lỗ Máy Thổi (`unit = blowing_machine`)

Xưởng áp dụng cơ chế chia lãi 50/50 cho tổ máy thổi PE/HDPE theo chuẩn Accounting Dimension của ERPNext:
* Mọi chứng từ Thu (`PT`) từ dịch vụ thổi màng và Chi (`PC`) cho hạt nhựa, điện, sửa chữa máy thổi đều được gắn thẻ `unit = blowing_machine`.
* Cuối tháng, Kế toán chạy báo cáo kết chuyển:
  $$\text{Lợi nhuận tổ thổi} = \sum \text{PT (blowing\_machine)} - \sum \text{PC (blowing\_machine)}$$
* Nếu có lãi: Lập Phiếu Chi `PC` loại `salary` chia 50% lợi nhuận cho thợ máy thổi.
* Không tạo các bảng tài khoản kế toán nội bộ phức tạp (TK 136/336).

---

## 7. Danh mục Mã lỗi Từ chối (Refusal Cases Summary)

| Mã lỗi HTTP | Tên lỗi | Nguyên nhân từ chối |
| :--- | :--- | :--- |
| `400` | `invalid_voucher_amount` | Số tiền chứng từ $\le 0$. |
| `400` | `allocation_exceeds_amount` | Tổng số tiền phân bổ trên các dòng vượt quá số tiền của phiếu. |
| `400` | `print_tool_unpaid` | Đơn hàng in mới chưa được thanh toán 100% tiền trục in. |
| `400` | `gate1_prepaid_unpaid` | Khách trả trước chưa nộp đủ tiền cọc ở Gate 1. |
| `400` | `gate2_receivable_unpaid` | Khách trả trước chưa thanh toán hết tiền hàng ở Gate 2. |
| `403` | `no_permission_refund` | Kế toán cố ý duyệt hoặc xuất phiếu chi hoàn cọc mà không có Giám đốc duyệt. |
| `400` | `invalid_voucher_state` | Thao tác sửa đổi hoặc phân bổ trên phiếu đã bị hủy (`cancel`). |
