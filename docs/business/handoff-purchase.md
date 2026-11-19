# Handoff Document: Xây dựng & Hoàn thiện Module Mua hàng (`/purchase`)

> **Brief bàn giao đang chạy:** tài liệu này là brief cho nhánh `feat/purchase-frontend` chưa merge. Mục "Trạng thái hiện tại của Repo" bên dưới là ảnh chụp tại commit ngày 19/11/2026. Sự thật hiện tại do `docs/FEATURES.md` và `docs/tech/purchase-api.md` giữ.

> **Mục đích tài liệu:** Bàn giao toàn diện bối cảnh, phân tích lỗi, chuẩn thiết kế đối chiếu `/sales`, kiến trúc nghiệp vụ ERPNext và hướng dẫn thực thi cho session mới sạch sẽ, không bị phân tán bởi context cũ.

---

## 1. Trạng thái hiện tại của Repo

* **Git Branch:** `feat/purchase-frontend` (trên nền commit `639fca6` của `main`).
* **Trạng thái Gate:**
  * `pnpm check`: **Pass 12/12 gates (Exit 0)** (docs, policy, comments, architecture, labels, features, dev port, binding types, typecheck, lint, build, unit tests).
  * `pnpm test:e2e tests/e2e/purchase.spec.ts`: **Pass (Exit 0)**.
* **Các file chính trong module:**
  * `src/modules/purchase/entry.tsx` (Route registration)
  * `src/modules/purchase/views/PurchasePage.tsx` (Main desktop page shell & tabs)
  * `src/modules/purchase/views/OrderPurchaseTab.tsx` (Tab 1: Mua theo đơn hàng)
  * `src/modules/purchase/views/SilkPurchaseTab.tsx` (Tab 2: Gia công in lụa)
  * `src/modules/purchase/views/StockPurchaseTab.tsx` (Tab 3: Mua tồn kho)
  * `src/modules/purchase/views/PurchaseOrderCreateDrawer.tsx` (Drawer tạo đơn mua)
  * `src/modules/purchase/views/PurchaseOrderViewDrawer.tsx` (Drawer xem PO & nhập kho inline)
  * `src/modules/purchase/views/PurchaseReturnDrawer.tsx` (Drawer trả hàng NCC)
  * `src/modules/purchase/views/SilkDispatchDrawer.tsx` (Drawer tạo phiếu gửi in)
  * `src/modules/purchase/views/SilkJobViewDrawer.tsx` (Drawer xem lệnh in lụa & phiếu A5)
  * `src/modules/purchase/public.css` (Stylesheet module purchase)
  * `tests/e2e/purchase.spec.ts` (E2E test suite)

---

## 2. Phân tích nguyên nhân gốc rễ 5 lỗi UI Người dùng vừa chỉ ra

Người dùng đã trực tiếp khoanh vùng và comment 5 lỗi UI trên các ảnh chụp bằng chứng. Session mới **bắt buộc phải giải quyết triệt để 5 lỗi này**:

### Lỗi 1: Header Drawer không nhất quán (`Đã đặt 🖨️ ×` — Image 4)
* **Hiện tượng:** Trên Drawer nhập kho / xem đơn mua, cụm trạng thái và icon in bị gom chung với nút close `×`.
* **Đối chiếu chuẩn `/sales` (`SalesFrame.tsx` & `Drawer.tsx`):**
  * Trong `/sales`, **Drawer Form/Nhập liệu** (`OrderFormBody`, `OrderEdit`, `QuotationFormDrawer`) **TUYỆT ĐỐI KHÔNG CÓ** icon máy in hay status pill trong header. Header form chỉ có duy nhất: `<h3>{title}</h3>` bên trái và nút close `×` bên phải.
  * Chỉ có **View Drawer chính** (`SalesFrame` View Drawer) mới có status pill bên cạnh tiêu đề, và nút in `sales-print` được render bên trong thanh trạng thái nếu là chứng từ in được.

### Lỗi 2 & 5: Ô Ghi chú bị lỗi layout ("Ghi chú là 1 dòng, không phải full" — Image 0 & Image 3)
* **Hiện tượng:** Ô nhập `Ghi chú trả hàng...` và `Ghi chú phiếu in...` đang được render như một thẻ `<input className="purchase-input">` full-width 100% trơ trọi ở đáy drawer, không theo chuẩn form của hệ thống.
* **Đối chiếu chuẩn `/sales` (`OrderEdit.tsx`):**
  * Ghi chú sử dụng class chuẩn `className="field__input"` với chiều cao `36px`, đặt bên trong hàng nhập liệu có căn lề padding chuẩn, hoặc dạng 1 dòng ngắn gọn không chiếm toàn bộ diện tích thô kệch.

### Lỗi 3 & 4: Lệch dòng dữ liệu trong bảng Drawer ("Lệch dòng" — Image 1 & Image 2)
* **Hiện tượng:** Trong bảng các dòng hàng của `PurchaseReturnDrawer` và `SilkDispatchDrawer`, cột text (Tên sản phẩm, số lượng) và cột có ô `<input>` nhập giá/số lượng bị lệch trục dọc (vertical baseline). Text chữ bị treo lên trên hoặc lệch xuống dưới so với con số bên trong input.
* **Nguyên nhân kỹ thuật:** Ô input cao `36px` nằm trong `<td>` có padding mặc định khiến cell bị phình, trong khi các cell chữ bên cạnh không có `vertical-align: middle` và line-height không đồng bộ.
* **Đối chiếu chuẩn `/sales` (`OrderEdit.tsx` & `sales.css`):**
  * Sử dụng cấu trúc `.unit-box` chuẩn:
    ```html
    <div className="unit-box">
      <input className="unit-box__input num" ... />
      <span className="unit-box__suffix">{unit}</span>
    </div>
    ```
  * Hoặc trong bảng `<table>`, các `td` phải có `vertical-align: middle;`, input trong cell có chiều cao `28px`–`32px` gọn gàng (`.purchase-table-input`), căn giữa tuyệt đối với text của các cột bên cạnh.

---

## 3. Kiến trúc Nghiệp vụ Chuẩn ERPNext đã được phê duyệt

1. **Vòng đời Mua hàng (Procurement Lifecycle):**
   * **Nhu cầu (Tab 1):** Nhu cầu phát sinh từ Đơn bán hàng. Nút `[ Tạo đơn mua ]` nằm trên từng dòng nhu cầu (`need-create-po-btn`). Thanh công cụ trên cùng của Tab 1 **không có nút Tạo đơn mua** (tránh 2 nút tạo đơn cạnh tranh).
   * **Mua tồn kho (Tab 3):** Không phụ thuộc đơn bán hàng, nút `[ Tạo đơn mua ]` nằm duy nhất ở góc phải thanh công cụ.
   * **Nhập kho 1 bước (Inline trong PO Drawer):** Không mở drawer riêng `PurchaseOrderReceiveDrawer`. Trong `PurchaseOrderViewDrawer`, khi đơn ở trạng thái `ordered` hoặc `partial_receipt`, người dùng bấm `[ Nhập kho ]` $\rightarrow$ form nhập kho inline mở ngay trong PO $\rightarrow$ nhập số lượng thực nhận $\rightarrow$ xác nhận. Hệ thống tự động tăng tồn kho và ghi nhận công nợ NCC dưới nền.
   * **Trả hàng NCC (Contextual Return):** Mỗi đợt nhận hàng trong phần "Lịch sử nhận hàng" của PO Drawer có nút `[ Trả hàng ]`. Bấm vào sẽ mở `PurchaseReturnDrawer` gắn chặt với đợt nhận đó:
     * Tiêu đề: `Trả hàng · [Tên NCC]`
     * Ngữ cảnh: `Đợt nhận: dd/MM`
     * Giới hạn: Số lượng trả không được vượt quá số lượng đã nhận của đợt đó.
     * Bằng chứng: Bắt buộc chọn 3 lý do chip (`Sai quy cách`, `Hàng hư hỏng`, `Lỗi in ấn`) và upload ảnh chứng minh lên Cloudflare R2.
     * Tự động hóa ngầm: Giảm công nợ NCC tương ứng và trừ kho dưới nền.

---

## 4. 9 Luật UI Core bắt buộc tuân thủ (Automatic Fail nếu vi phạm)

1. **Short-name only (`name`):** Mọi table cell, chip, picker, header hiển thị `name` ngắn gọn, không hiển thị mã máy (`PO-`, `DH-`, `PN-`) hoặc `full_name`.
2. **Column header alignment parity:** Header `<th>` và dữ liệu `<td>` căn chỉnh 1:1: text căn trái, số/tiền căn phải (`.num`), trạng thái căn giữa (`.center`).
3. **Shared borderless Drawer print icon:** Dùng prop `onPrint` của `Drawer` (tự động render icon SVG máy in 32×32px không viền trong `.drawer-header__actions`), không tự nhét nút in vào `status` và không dùng nút có viền hoặc text `[ In ]`.
4. **Smart date formatting:** Cùng năm hiển thị `dd/MM` (VD: `19/11`), khác năm `dd/MM/yyyy`.
5. **The 4 Drawer bans:** Cấm nhãn bên ngoài (`<label>`), cấm dòng phụ, cấm hộp lồng hộp (nested card), cấm tiêu đề giải thích.
6. **100% Peer layout parity:** Mọi màn hình dùng chung cấu trúc:
   ```html
   <div className="page page--<screen>">
     <div className="catalog-toolbar">
       <div className="tabs" role="tablist">...</div>
       <div className="catalog-toolbar__actions">...</div>
     </div>
     <section className="catalog-section">
       <div className="catalog-table-wrap table-wrap--scroll">
         <table className="catalog-table">...</table>
       </div>
     </section>
   </div>
   ```
   Cấm tuyệt đối tạo class bọc bảng riêng như `.purchase-table-wrap`, cấm viền hộp bo góc quanh bảng danh sách.
7. **Single action path:** Không tạo 2 nút cho cùng 1 hành động ở cả toolbar và row.
8. **Drawer minimalism:** Single source of truth trong View Drawer. Nhập kho inline, không tạo drawer trung gian.
9. **Reliable visual evidence:** Screenshot Playwright phải `await expect(locator).toBeVisible()` và chờ DOM ổn định trước khi chụp, không chụp màn hình đen `#110f0d`.

---

## 5. Checklist công việc cụ thể cho Session Mới

1. **Chỉnh sửa Header các Drawer:**
   * Xem xét `PurchaseOrderViewDrawer`, `PurchaseReturnDrawer`, `SilkDispatchDrawer`, `SilkJobViewDrawer`.
   * Đảm bảo Drawer Form không có status pill/máy in thừa thãi. Drawer View có status pill căn chuẩn bên cạnh title.
2. **Sửa lỗi Lệch dòng (Vertical Baseline Misalignment):**
   * Trong `PurchaseReturnDrawer`, `SilkDispatchDrawer`, và bảng Nhập kho inline:
   * Chỉnh sửa style của input trong table cell: dùng `.table-cell-input` (chiều cao `28px` hoặc `30px`, `padding: 0 8px`, `vertical-align: middle`).
   * Đảm bảo các `<td>` lân cận có `vertical-align: middle` để text và số lượng thẳng hàng 100% với giá trị trong ô input.
3. **Sửa lỗi Ô Ghi chú:**
   * Thay thế các input ghi chú full-width thô sơ bằng cấu trúc field chuẩn hoặc dòng ghi chú gọn gàng (`className="field__input"`), có padding và giới hạn chiều rộng hợp lý.
4. **Chạy kiểm tra & Bằng chứng:**
   * Chạy `pnpm check` đảm bảo 12/12 cổng Exit 0.
   * Chạy `pnpm test:e2e tests/e2e/purchase.spec.ts` sinh lại các file `.png` sắc nét, không lệch dòng.
   * Cung cấp từng link hình ảnh để người dùng review.
