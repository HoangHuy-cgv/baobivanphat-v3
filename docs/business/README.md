# Hồ sơ Vận hành Xưởng Bao bì Vạn Phát (Factory Operating Profile)

Bản tài liệu này là bức tranh tổng quan thực tế (Big Picture) của Xưởng Bao bì Vạn Phát. Mọi kiến trúc module, schema cơ sở dữ liệu và màn hình giao diện phải bám sát quy mô thực tế này, không tự ý suy diễn các abstraction phức tạp.

---

## 1. Quy mô & Con người (Factory Scale)

* **Quy mô hoạt động**: 5–10 nhân sự, xử lý **1–10 đơn hàng/ngày**.
* **Định hướng kiến trúc**: Tối giản theo triết lý Elon Musk & Lauren Tan (`pstack`), đối chiếu quy trình lõi với chuẩn **ERPNext v16**.
* **7 Vai trò thực tế tại xưởng**:
  1. **Giám đốc (`director`)**: Duyệt công nợ trả sau cho khách, duyệt chi tiền hoàn cọc, duyệt hủy đơn đã chạy sản xuất, xem báo cáo lãi lỗ.
  2. **Kế toán (`accountant`)**: Quản lý thu chi (lập/duyệt Phiếu Thu `PT`, Phiếu Chi `PC`), theo dõi công nợ, mua vật tư nhập kho (`PO`, `PN`), tạo đối tác/hàng hóa.
  3. **Kinh doanh (`sales`)**: Tiếp nhận nhu cầu khách hàng, tạo báo giá (`draft`), gắn file thiết kế in, theo dõi chốt đơn (`sale`).
  4. **Quản đốc xưởng (`workshop_manager`)**: Điều phối lệnh sản xuất (`SX`), giao nhận túi đi in lụa Thanh Tùng (`IN`), kiểm soát tiến độ xưởng.
  5. **Thợ kỹ thuật (`technician`)**: Vận hành và ghi nhận sản lượng máy thổi màng, máy in.
  6. **Công nhân (`worker`)**: Vận hành máy cắt túi, đóng phụ kiện nẹp/vòi, đóng gói thành phẩm.
  7. **Thủ kho (`warehouse`)**: Ghi nhận vật tư nhập xưởng, xuất kho vật tư cho máy, lập phiếu giao hàng (`PX`).

---

## 2. Năng lực Sản xuất & 4 Dòng Sản phẩm

Xưởng sở hữu các máy móc nội bộ (Máy thổi PE/HDPE, máy cắt túi, máy đóng nẹp/vòi) và liên kết gia công ngoài (in lụa Thanh Tùng, xưởng ghép màng):

| Nhóm sản phẩm (`group`) | Tên gọi thực tế | Quy trình sản xuất / Cung ứng |
| :--- | :--- | :--- |
| `single_film_pouch` | **Túi màng đơn** (PE, HDPE) | Thổi màng tại xưởng -> Cắt túi -> Chuyển sang cơ sở Thanh Tùng in lụa -> Nhận về giao khách. Mua/thổi chính xác theo đơn hàng. |
| `tui_ngcs` | **Túi nước giặt có sẵn** | Làm sẵn tồn kho (mua màng in sẵn, ghép màng, cắt trữ kho theo 8 màu, 3 size). Khi khách đặt: xuất kho -> chuyển Thanh Tùng in lụa thương hiệu -> gắn vòi/nẹp -> giao hàng. |
| `laminated_pouch` | **Túi ghép màng** (túi zipper, 3 biên...) | Đặt mua màng in ống đồng bên ngoài (theo trục in của khách) -> Cắt thành túi tại xưởng -> Đóng nẹp/zipper -> Giao khách. |
| `laminated_roll` | **Cuộn màng ghép** | Đặt mua cuộn màng in ống đồng bên ngoài theo trục in -> Sang cuộn/chia cuộn theo khổ yêu cầu -> Giao nguyên cuộn cho khách tự đóng gói. |

---

## 3. Đối tác Gia công Ngoài (Outsourcing)

1. **Cơ sở in lụa Thanh Tùng**:
   * Là đối tác gia công in lụa **duy nhất** của xưởng (`silk_supplier`).
   * Thanh toán theo hình thức trả sau (`postpaid`). Tiền công in lụa tính thuần túy trên số túi in đạt (`returned_qty * unit_price`).
   * Số lượng túi bị in lem mực/lỗi hỏng (`damaged_qty`) được Vạn Phát ghi nhận là hao hụt sản xuất bình thường (`damaged_writeoff`), không phạt trừ tiền vỏ túi vào công in của Thanh Tùng.
2. **Xưởng khắc trục in ống đồng**:
   * Khắc trục in cho các đơn hàng mẫu mới (`new_print`) thuộc dòng túi ghép / cuộn ghép.
   * **Quy tắc cứng**: Tiền khắc trục in là chi phí độc lập, khách hàng bắt buộc phải thanh toán **100% tiền trục in** thì xưởng mới tiến hành đặt hàng khắc trục.

---

## 4. Vòng đời 1 Đơn hàng (End-to-End Operational Lifecycle)

```
[1. Khách hỏi & Báo giá] 
  │  (Sales tạo Đơn hàng draft -> Nhập đơn giá -> Gắn file thiết kế)
  ▼
[2. Chốt Đơn hàng (sale)]
  │  (Đơn hàng mở công nợ order_receivable)
  ▼
[3. Cổng Đặt cọc (Gate 1)]
  │  - Khách prepaid: Bắt buộc thu cọc 50% tiền túi + 100% tiền trục in (nếu có mẫu mới) qua Phiếu Thu (PT).
  │  - Khách postpaid: Bỏ qua Gate 1.
  ▼
[4. Mua hàng & Sản xuất]
  │  - Kế toán tạo Lệnh mua hàng (PO) mua màng/vật tư hoặc xuất kho túi có sẵn.
  │  - Quản đốc tạo Lệnh sản xuất (SX) cho máy cắt, hoặc Phiếu in lụa (IN) chuyển sang Thanh Tùng.
  ▼
[5. Nghiệm thu & Chốt sản lượng]
  │  - Hàng gia công in xong về xưởng; thợ hoàn thành cắt/đóng nẹp.
  │  - Sản lượng thực tế (produced) tự động cập nhật lại tổng tiền đơn hàng cần thanh toán.
  ▼
[6. Cổng Giao hàng (Gate 2)]
  │  - Khách prepaid: Bắt buộc thu đủ 100% tiền hàng (order_receivable = 0) mới cho phép xuất kho.
  │  - Khách postpaid: Bỏ qua Gate 2, giao hàng trước thu tiền sau.
  ▼
[7. Xuất kho Giao hàng (PX)]
  │  - Thủ kho lập Phiếu giao hàng PX -> Trừ tồn kho thành phẩm -> Khách nhận hàng.
  ▼
[8. Quyết toán & Chia lãi Tổ máy thổi]
     - Kế toán đối soát công nợ khách hàng qua các dòng phân bổ Phiếu Thu (PT).
     - Cuối tháng kết chuyển thu/chi có gắn dimension unit = blowing_machine để chia lãi 50/50 cho thợ thổi.
```

---

## 5. Bản đồ 5 Miền Nghiệp vụ (Domain Specifications)

Mỗi miền nghiệp vụ được đặc tả bằng một tài liệu duy nhất theo chuẩn Lauren Tan (`pstack` - State Machine, Invariants, Refusals & Verification):

1. [docs/business/flow.md](flow.md): **Luồng Chứng từ Đơn hàng & Sản xuất**
   * Đơn bán hàng (`sales_order` — `DH`): Báo giá `draft`, Chốt `sale`, Hủy `cancel`.
   * Lệnh sản xuất (`work_order` — `SX`): Điều phối các công đoạn máy xưởng.
   * Phiếu giao hàng (`delivery_note` — `PX`): Xuất giao hàng và xử lý trả hàng (`is_return`).
2. [docs/business/money.md](money.md): **Phân hệ Thu Chi & Dòng tiền**
   * Chứng từ thu chi (`cash_voucher` — `PT`/`PC`) theo chuẩn ERPNext Payment Entry + Payment Entry Reference.
   * Hai cổng cọc Gate 1 & Gate 2; quy định thanh toán 100% trục in.
   * Xử lý cọc khi hủy đơn (chuyển thành khoản trả trước `unallocated_advance` hoặc chi hoàn trả `customer_refund`).
   * Hạch toán lãi lỗ máy thổi qua dimension `unit = blowing_machine`.
3. [docs/business/supply.md](supply.md): **Cung ứng, Tồn kho & Gia công In lụa**
   * Đơn mua hàng (`purchase_order` — `PO`) & Phiếu nhập kho (`receipt` — `PN`).
   * Gia công in lụa Thanh Tùng (`print_job` — `IN`): Giao nhận túi, hao hụt in, thanh toán công in.
   * Sổ kho tức thời (`stock_ledger_entry`) & Công thức định mức sản xuất, phế liệu.
4. [docs/business/catalog.md](catalog.md): **Danh mục Chủ (Master Data)**
   * Đối tác (`partner` — `DT`): Khách hàng, Nhà cung cấp (Vật tư / In lụa).
   * Hàng hóa (`product` — `SP`) & Vật tư (`material` — `NVL`).
   * Định mức vật tư (`bom`): 1 BOM hiện hành duy nhất cho sản phẩm cần sản xuất.
   * Trục in ống đồng (`print_tool` — `TRUC`): Bộ trục, chu vi, số màu, khổ in.
   * Bảng quy cách túi nẹp/zipper/3 biên.
5. [docs/business/roles.md](roles.md): **Phân quyền & Giao diện Điện thoại**
   * Ma trận phân quyền hành động cụ thể cho 7 vai trò.
   * Quy tắc thao tác trên điện thoại cho xưởng (Thợ máy, Thủ kho, Quản đốc).
6. [docs/business/glossary.md](glossary.md): **Từ điển Thuật ngữ, Mã & Nhật ký Thay đổi**
   * Thuật ngữ Anh - Việt, quy tắc sinh mã tự động (`code_allocation`), Change Log.
   * Bảng đối chiếu thuật ngữ Vạn Phát ↔ ERPNext v16.
