# Supply (Mua hàng, Tồn kho, Gia công In lụa & Sản xuất)

Tài liệu này đặc tả mô hình miền (Domain Model), quy trình cung ứng mua vật tư, theo dõi sổ kho, quản lý gia công in lụa ngoài tại cơ sở Thanh Tùng và tính toán công đoạn sản xuất tại xưởng.

Cấu trúc tuân theo chuẩn Lauren Tan (`pstack`): **State Machine → Invariants & Formulas → Refusals → Verification**.

---

## 1. Mua hàng & Nhận hàng (`purchase_order` — `PO` & `receipt` — `PN`)

### 1.1 Đơn Mua hàng (`purchase_order` — `PO`)

Kế toán lập đơn mua hàng gửi nhà cung cấp (`PO-YYMM-NNN`). Đơn mua hàng phục vụ 2 mục đích:
1. `order`: Mua vật tư phục vụ trực tiếp cho một đơn bán hàng (`sales_order_id`, `sales_order_line_id`). Hệ thống gợi ý số lượng theo BOM + 2% hao hụt. Kế toán được phép điều chỉnh số lượng theo quy cách cuộn hoặc MOQ của nhà cung cấp.
2. `stock`: Mua trữ kho dùng chung (`plain_film` màng mộc, hạt nhựa, phụ kiện nẹp/vòi/van, bao bì đóng gói).

**State Machine (Máy trạng thái tính toán)**:
* `ordered`: Đã gửi đơn đặt hàng cho nhà cung cấp.
* `partial_receipt`: Đã nhận một phần hàng hóa.
* `received`: Đã nhập kho đủ số lượng đặt.
* `cancel`: Hủy đơn (chỉ hủy khi chưa nhập kho hoặc sau khi đã làm thủ tục trả hàng nhà cung cấp).

### 1.2 Phiếu Nhập kho (`receipt` — `PN`)

Thủ kho ghi nhận hàng hóa thực tế nhập cổng xưởng. Nhập kho ghi trực tiếp vào Sổ kho (`stock_ledger_entry`) và mở công nợ phải trả nhà cung cấp ngay lập tức, không chờ phiếu chi.

**Quy tắc nhận hàng**:
* Chấp nhận dung sai cuộn/màng thực tế do nhà cung cấp giao lệch nhẹ so với PO. Công nợ mở theo số lượng thực nhận.
* **Hàng trả lại NCC (`is_return = true`)**:
  * Khi phát hiện hàng lỗi (`wrong_spec`, `damaged`, `print_error`), Thủ kho lập phiếu trả hàng liên kết với phiếu nhập gốc (`return_against`).
  * Ghi sổ kho xuất trả hàng, tự động giảm trừ công nợ phải trả nhà cung cấp. Nếu số tiền trả lại lớn hơn công nợ chưa trả, nhà cung cấp chuyển khoản hoàn lại qua Phiếu Thu `PT` hoặc cấn trừ đơn sau.

---

## 2. Quản lý Tồn kho (`stock_ledger_entry`)

Xưởng sử dụng **một sổ kho duy nhất** (`stock_ledger_entry`) ghi nhận mọi biến động xuất nhập tồn:
* Tham chiếu trực tiếp: `material_id` (vật tư màng, phụ kiện, hạt nhựa, phế liệu) hoặc `product_id` (túi bán thành phẩm, túi thành phẩm `tui_ngcs`, túi màng đơn).
* **Bất biến số dư kho (Non-negative Invariant)**:
  $$\text{Tồn kho tức thời } \ge 0$$
  Hệ thống từ chối mọi giao dịch xuất kho làm tồn kho âm (`400 negative_stock`).

### Phế liệu xưởng (`scrap`)
* Phế liệu màng nhựa được theo dõi bằng kg trong sổ kho dưới mã vật tư phế liệu.
* Phát sinh sau khi thợ cân màng hỏng/phế phẩm cuối ca.
* Khi bán phế liệu: Kế toán lập một dòng điều chỉnh xuất kho (`adjustment`) kèm một Phiếu Thu tiền mặt `PT` loại `scrap_sale`.

---

## 3. Gia công In lụa Ngoài tại Cơ sở Thanh Tùng (`print_job` — `IN`)

Cơ sở Thanh Tùng là xưởng in lụa ngoài **duy nhất** thực hiện in ấn cho dòng túi màng đơn (`single_film_pouch`) và túi nước giặt có sẵn (`tui_ngcs`).

### 3.1 Cấu trúc & State Machine

Phiếu gia công in (`print_job` — `IN-YYMM-NNN`) theo dõi từng dòng đơn hàng xuất xưởng đi in:
* Quản đốc/Thủ kho ghi nhận: `sent_qty` (số lượng túi xuất đi in), `returned_qty` (số lượng túi in đạt trả về), `damaged_qty` (số lượng túi bị in lem/hỏng).

**State Machine (Máy trạng thái)**:

| Trạng thái (`state`) | Ý nghĩa nghiệp vụ |
| :--- | :--- |
| `job_draft` | Lập danh sách túi cần gửi đi in lụa. |
| `sent` | Xuất túi khỏi xưởng giao sang cơ sở Thanh Tùng. |
| `partial` | Thanh Tùng giao trả một phần hàng in. |
| `closed` | Đã nhận đủ toàn bộ túi gửi đi ($\text{returned\_qty} + \text{damaged\_qty} == \text{sent\_qty}$). |
| `cancel` | Hủy phiếu (khi túi chưa chuyển sang cơ sở in). |

### 3.2 Bất biến Kinh tế & Giao hàng (Invariants)

1. **Công nợ gia công in lụa**:
   $$\text{Công nợ mở trên PN/IN} = \text{returned\_qty} \times \text{đơn giá in theo size} + \text{VAT}$$
   *(Chỉ trả tiền công in cho các túi đạt tiêu chuẩn; túi hỏng không phát sinh công nợ).*
2. **Xử lý túi in hỏng (`damaged_qty`)**:
   * Vạn Phát ghi nhận số túi hỏng thành hao hụt sản xuất (`damaged_writeoff`) trên sổ kho.
   * Xưởng Thanh Tùng không bị phạt trừ tiền vỏ túi vào tiền công in.
3. **Chặn giao hàng khi in chưa xong**:
   * Đơn bán hàng bị **chặn xuất kho giao hàng (PX)** nếu còn bất kỳ phiếu in lụa nào chưa hoàn tất (`sent_qty - returned_qty - damaged_qty > 0`).

---

## 4. Công thức Sản xuất & Hao hụt tại Xưởng (Production Math)

### 4.1 Khổ màng & Số làn xẻ (`lanes`)
$$\text{lanes} = \left\lfloor \frac{\text{web\_width\_mm}}{\text{finished\_width\_mm}} \right\rfloor \ge 1$$
*Cho phép biên mép thừa 10–20 mm khi khổ màng đầu vào lớn hơn bội số của khổ thành phẩm.*

### 4.2 Sản lượng Túi Lý thuyết & Hao hụt (Waste Formula)
* **Số túi lý thuyết tạo ra từ cuộn màng**:
  $$\text{theoretical\_bags} = \frac{\text{finished\_meter} \times 1000}{\text{cut\_pitch\_mm}}$$
* **Hao hụt sản xuất thực tế**:
  $$\text{waste\_bags} = \text{theoretical\_bags} - \text{good\_bags}$$
* **Định mức hao hụt chuẩn**: Cho phép hao hụt tối đa **2% trên toàn bộ lệnh sản xuất**. Nếu vượt quá 2%, hệ thống gắn cờ cảnh báo (`waste_warning`) để Quản đốc kiểm tra, không chặn nhập sản lượng thực tế của máy.

---

## 5. Danh mục Mã lỗi Từ chối (Refusal Cases Summary)

| Mã lỗi HTTP | Tên lỗi | Nguyên nhân từ chối |
| :--- | :--- | :--- |
| `400` | `negative_stock` | Thao tác xuất kho làm tồn kho âm. |
| `400` | `silk_job_pending` | Xuất giao hàng PX khi túi vẫn đang ở xưởng in Thanh Tùng. |
| `400` | `invalid_lanes` | Khổ màng vào nhỏ hơn khổ thành phẩm (`web_width < finished_width`). |
| `400` | `invalid_return_qty` | Số lượng xuất trả nhà cung cấp lớn hơn số lượng đã nhận trên PN. |
| `400` | `insufficient_raw_material` | Khởi động lệnh sản xuất khi tồn kho màng hoặc phụ kiện trong BOM không đủ. |
