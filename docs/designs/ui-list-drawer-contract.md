# UI List, Drawer & Screen Contract

Single source of truth for frontend layout, design tokens, shared UI primitives, and screen-by-screen behaviour in Bao Bi Van Phat v3.
No UI screen, list table, card list, or drawer may invent columns, modes, or layout chrome outside this contract.

---

## 1. Design Philosophy & Reference Layouts

Internal operations tool for **5-10 office users** and **phone-first floor roles** (`warehouse`, `technician`, `worker`). Reject ERPNext/Odoo form sprawl, multi-tab detail pages, and generic back-office dashboards.

Borrow layout patterns (expressed in plain CSS per `docs/tech/stack.md`, no Tailwind or external component kit):

| Pattern | Reference Repo | What v3 Adopts |
| :--- | :--- | :--- |
| List + Side Drawer | `twentyhq/twenty` | One fitted list table per screen; clicking a row opens a 520px right-hand drawer instead of navigating away. |
| Dual View & Blocking Clarity | `makeplane/plane` | Desktop Kanban <-> List switch on `production`; 3-line cards flagging blocked or paused work; home attention queue. |
| Collapsible Responsive Shell | `satnaing/shadcn-admin` | Clean Vite + React shell; left sidebar on desktop collapses cleanly to compact mobile navigation at `390px`. |

---

## 2. Design Tokens & Responsive Breakpoints

Visual source of truth for palette and font lives in `src/modules/access/views/theme.css` (VP Warm Dark).

| Token Group | Locked Standard |
| :--- | :--- |
| Surfaces | `--canvas` (`#110f0d`), `--card` (`#161412`), `--section` (`#1a1714`) |
| Text | `--text` (`#f5f5f5`), `--text-body` (`#e5e5e5`), `--text-muted` (`#a3a3a3`), `--text-faint` (`#737373`) |
| Actions & Semantic | `--primary` (`#2563eb`), `--brand` (`#ec1c24`), `--success` (`#34d399`), `--warning` (`#fbbf24`), `--danger` (`#f87171`) |
| Typography | `"Be Vietnam Pro"` (`--font`) everywhere; `--text-base` (`14px`) body, `--text-xl` (`20px`) page title, `--text-lg` (`18px`) drawer title, `--text-sm` (`12px`) secondary labels; `font-variant-numeric: tabular-nums` on all quantities and `đ` money cells |
| Spacing Scale | `8px` tight gap, `12px` card/row gap, `16px` section gap, `24px` page/drawer padding |
| Desktop (`>= 768px`) | `240px` left sidebar, `100vh` shell (`overflow: hidden` on page shell), `520px` right slide-over drawer, `38-40px` control height |
| Phone (`390px-767px`) | Left sidebar hidden behind compact mobile header + bottom/menu navigation; `100vw` full-width drawer; minimum `44px` touch target height on all buttons and inputs; zero horizontal overflow |

---

## 3. Shared UI Kit Primitives (`src/modules/platform/views/`)

Feature views (`src/modules/*/views/`) must compose only these seven primitives rather than building bespoke chrome:

1. **`PageShell` + `Toolbar`**: Single top row containing status/entity tabs on the left, one search field, and at most one primary `+ Thêm <đối tượng>` button on the right. No decorative KPI banner above list tabs unless specified for a screen below.
2. **`FittedTable` (Desktop) & `MobileCardList` (Phone)**:
   - Desktop list tables use `useFitPagination` (`src/modules/platform/views/fit-page.ts`) so rows fit inside the viewport without vertical window scroll.
   - Maximum **5-6 columns** including `STT` (`56px`).
   - Hide internal machine codes (`DT`, `NVL`, `SP`, `DH`, `PO`, `PN`, `PX`, `SX`, `PT`, `PC`) from list tables; the sole exception is the cylinder engraving code on `Trục in` (`v3-codes-are-for-machines`).
   - On viewports `< 768px`, multi-column tables are replaced by stacked vertical cards (`<= 3` concise text lines per card).
3. **`StatusPill`**: Borderless status pill using vocabulary from `docs/business/glossary.md` §2.
4. **`AlertStrip`**: Single-line banner above the table or inside the drawer body for action results (`status`) or blocking reasons (Gate 1 / Gate 2 / `403` / `400`).
5. **`RecordDrawer` (`src/modules/platform/views/Drawer.tsx`)**: Right-hand panel (`520px` desktop, `100vw` phone) supporting in-place `view`, `create`, and `edit` modes; closes via `×`, `Escape`, or backdrop click.
6. **`CollapsibleGroup` (`<details>`)**: Closed-by-default disclosure container for secondary specs, child documents, and `Lịch sử sửa (n)`.
7. **`MoneySummary` & `PropertyGrid`**: Right-aligned `tabular-nums` currency rows in `đ` and a `130px | 1fr` definition list for primary properties.

### Dead-Nav Hide Rule

Sidebar and Home screen cards render **only routes that are mounted and working**. Unshipped screens (`purchase`, `production`, `money`, `me`, and `inventory` until real) stay hidden from navigation (`v3-dead-nav-hidden-2026-11-10`) rather than showing greyed-out disabled links.

---

## 4. Drawer Modes (`view`, `create`, `edit`)

### 4.1 `view` Drawer
* **Header**: Short name title + one `StatusPill` + close `×`. No action toolbar in the header.
* **Body (maximum 3 open blocks)**:
  1. Single-line context metadata (date, owner, or current step progress strip).
  2. Core business block (product spec/money summary/PO lines/work step action).
  3. Conditional warning `AlertStrip` (rendered only when a business gate or rule currently blocks progress).
* **Collapsed by default (`<details>`)**: Secondary details, design/attachment metadata, child documents (`Chứng từ liên quan (n)`), BOM summary when not editing, and `Lịch sử sửa (n)`. Machine codes stay out of the main property block (shown only as subtle header metadata or collapsed info if needed).
* **Footer**: Left side holds at most one destructive button (`Hủy đơn`, `Ngưng dùng`) only when the signed-in role holds permission. Right side holds `Sửa` (`button--ghost`) + at most one primary next-step button (`Chốt đơn`, `Duyệt`, `Ghi sổ`).

### 4.2 `create` Drawer
* **Progressive Disclosure**: Show only fields valid for the selected primary type/group (e.g., `Sản phẩm` hides pouch gussets/accessories when `Cuộn màng ghép` or `Túi NGCS` is chosen; `Đối tác` renders role-specific fields only while that role checkbox is ticked).
* **2-Column Grid for Short Inputs**: Paired dimensions and numbers (`Dài` | `Rộng`, `Khổ nguyên liệu` | `Khổ thành phẩm`, `Số lượng` | `Đơn giá`) sit side by side (`grid-template-columns: 1fr 1fr`) rather than stretching one input per row.
* **Collapsed Optional Group**: Low-frequency legal/optional fields (e.g., `Tên pháp lý đầy đủ`, `Mã số thuế`, notes) collapse into `<details>Thông tin bổ sung</details>` when not required for daily entry.
* **Footer**: `Hủy` (`button--ghost`) + `Lưu` (`button--primary`), disabled with pending label while submitting to prevent duplicate creation.

### 4.3 `edit` Drawer
* Switches in place inside the open drawer (`Hủy` returns to `view`, never discarding the drawer context).
* Editing a confirmed record (`Đã chốt` order before child documents exist) displays a required `Lý do sửa` input directly above the footer; saving without a reason is refused.

---

## 5. Screen-by-Screen Contracts

### 5.0 `/` — Home (`HomePage`)
* **Job**: Answer in 3 seconds *"What needs my attention or is currently blocked?"* and route the user to their entitled screens.
* **Roles & Device**: All 7 roles (Desktop + Phone `390px`).
* **Visible without clicking**:
  * Top grid of entitled active screen cards.
  * On Desktop (`director`, `workshop_manager`, `accountant`, `sales`): one compact **"Cần xử lý / Đang bị chặn"** queue (`<= 8` rows: unpriced drafts, Gate-blocked confirmed orders, `PC` refunds awaiting Director approval, paused/overdue `Lệnh sản xuất`).
* **User actions**: Click any blocked row or screen card to navigate straight to the target screen/drawer.

### 5.1 `/catalog` — `Danh mục` (`catalog`)
* **Job**: Maintain clean master data once so operational screens only pick.
* **Roles & Device**: `director`, `workshop_manager`, `accountant` (Desktop).
* **Visible without clicking**: 5 tabs (`Đối tác`, `Vật tư`, `Sản phẩm`, `Trục in`, `Nhân viên`), search input, `+ Thêm <thực thể>`, and one 4-5 column `FittedTable`:
  * `Đối tác`: `STT | Đối tác | Phân loại | Điều khoản | Phụ trách`
  * `Vật tư`: `STT | Tên vật tư | Nhóm | Quy cách | Đơn vị`
  * `Sản phẩm`: `STT | Sản phẩm | Nhóm sản phẩm | Quy cách tóm tắt | Giá bán` (drop the `Lanes` / `Số làn` list column per `v3-product-list-drops-lanes-2026-11-10`; move summary spec inline)
  * `Trục in`: `STT | Mã khắc trục | Sản phẩm | Khách hàng | Vị trí`
  * `Nhân viên`: `STT | Tên ngắn | Số điện thoại | Vai trò | Trạng thái` (plus 1-click `Mở khoá tài khoản` button on locked rows for Director only)
* **User actions**: Create/edit records in drawers; Director unlocks locked employees or deactivates masters (`Ngưng dùng`); `Số làn` (`lanes`) renders in Vietnamese inside `ProductViewDrawer`; product form filters inputs dynamically by `product_group`.

### 5.2 `/sales` — `Bán hàng` (`sales`)
* **Job**: Turn quotation drafts into confirmed orders, track delivery progress, and surface payment gates clearly.
* **Roles & Device**: `director`, `workshop_manager`, `accountant`, `sales` (Desktop; `sales` sees own customer book only).
* **Visible without clicking**: 4 state filter tabs (`Tất cả | Báo giá nháp | Đã chốt | Đã hủy`), search (`Tìm khách hàng, mã đơn`), `+ Thêm đơn hàng`, and 6-column `FittedTable`:
  `STT | Khách hàng (with Nhãn hàng subtitle) | Trạng thái | Tổng cần thanh toán | Đã thu | Còn phải thu`.
* **Drawer (`sales-drawer`)**:
  * Top 1-line progress strip: `Tạo đơn -> Chốt/Cọc -> Sản xuất/Mua -> Tất toán -> Giao`.
  * Open block: Product lines (with 5-column ledger `SL / Nhận / SX / Giao / Còn` per `docs/features/sales-order-create.md`) + 4-row tax summary directly beneath (`Tiền hàng (chưa VAT)`, `Phí trục`, `Thuế VAT 8%`, `Tổng cộng`, plus `Đã thu` and `Còn phải thu`).
  * Conditional `AlertStrip` when Gate 1 (`gate1_prepaid_unpaid` / `print_tool_unpaid`) or Gate 2 (`gate2_receivable_unpaid`) blocks the order.
  * Collapsed `<details>`: `Trục in & Tệp thiết kế` (design file name only per `v3-sales-drawer-image-deferred-2026-11-06`, with file upload/attach input), `Chứng từ liên quan (n)`, and `Lịch sử sửa (n)`.
  * Footer: Price entry / `Chốt đơn` on eligible `draft`; `Sửa` (with required `Lý do sửa`) on `sale` before child documents exist; `Hủy nháp` / `Hủy đơn` on left for authorized roles.

### 5.3 `/purchase` — `Mua hàng` (`purchase`)
* **Job**: Buy raw film/materials for confirmed orders or shared stock, track supplier receipts, and settle supplier returns.
* **Roles & Device**: `director`, `accountant` (Desktop).
* **Visible without clicking**: Status filter tabs (`Tất cả | Đã đặt | Nhận một phần | Đã nhận đủ | Đã hủy`), origin filter (`Theo đơn | Nhập kho`), search, `+ Tạo đơn mua`, and 5-column `FittedTable`:
  `STT | Nhà cung cấp | Nguồn / Đơn hàng | Tổng tiền | Trạng thái`.
* **User actions**: Create `PO` (when order-linked, pre-fills BOM need + 2% allowance, editable for MOQ); view receipt progress in Drawer; trigger `Tạo Phiếu nhận hàng` or `Phiếu trả hàng` when defective goods arrive; `<details>` holds linked `Phiếu nhận hàng` rows and `Lịch sử sửa (n)`.

### 5.4 `/production` — `Sản xuất` (`production`)
* **Job**: Give office planners a live bottleneck board (`Kanban`) and give floor technicians a phone-first execution list.
* **Roles & Device**: `director`, `workshop_manager` (Desktop), `technician` (Phone `390px`).
* **Visible without clicking**:
  * **Desktop**: Default **Kanban board** grouped by machine stage (`Chờ nhận | Đang làm | Tạm dừng | Xong`), toggleable to `Danh sách`. Each card shows max 3 lines: Product + Customer, Target quantity, Assignee / red warning pill if `Tạm dừng` or waste > 2%.
  * **Phone (`390px`)**: **No Kanban** (`v3-phone-no-kanban-2026-11-03`). Shows stacked `"Việc của tôi"` cards (and direct deep-link from Telegram notification).
* **User actions**:
  * Desktop (`director`, `workshop_manager`): `+ Tạo Lệnh sản xuất` (`sales` or `stock` origin), flag `priority`, monitor machine specs (`Khổ nguyên liệu`, `Khổ thành phẩm`, `Số làn`), issue rework `Lệnh sản xuất`.
  * Phone (`technician`): Large touch buttons (`>= 44px`) for `Nhận thẻ`, `Tạm dừng` (with reason), `Tiếp tục`, `Báo số lượng` (good output + optional end-of-run `Phế liệu kg`). Offline saves fail clearly with `"Mất kết nối. Cần có mạng để lưu."`.

### 5.5 `/inventory` — `Kho` (`inventory`)
* **Job**: Answer *"What came in or went out, and what is the current stock balance?"* on a phone, and manage Thanh Tung silk dispatches.
* **Roles & Device**: `warehouse` (Phone `390px`), `director`, `accountant` (Desktop).
* **Visible without clicking**: Two sub-views (`Tồn kho` | `Phiếu gửi in`), item search, period selector (`Hôm nay | Tuần | Tháng | Năm`), prominent **Current Balance Card** above recent `stock_ledger_entry` movements when an item is selected.
* **User actions**:
  * `warehouse` (Phone): Draft `Phiếu nhận hàng` (`PN`), draft `Phiếu giao hàng` (`PX`) with camera photo upload (`<= 5 MiB`, required before done), draft `Phiếu trả hàng`, and record `Phiếu gửi in` dispatch/return counts for Thanh Tung.
  * `accountant` / `director` (Desktop): Filter and post `Nháp phiếu nhận` (`PN`), post `Điều chỉnh kiểm kê` / `Phế liệu`, reconcile `Phiếu gửi in` returns.

### 5.6 `/money` — `Tài chính` (`money`)
* **Job**: Record `Phiếu thu` (`PT`) and `Phiếu chi` (`PC`), track receivables/payables, and enforce Director approval on customer refunds.
* **Roles & Device**: `director`, `accountant` (Desktop).
* **Visible without clicking**: 3 tabs (`Công nợ | Phiếu thu | Phiếu chi`), `+ Lập phiếu`.
  * On `Công nợ` tab: Two top KPI figures (`Tổng phải thu` and `Tổng phải trả`) above a 4-column table (`STT | Đối tác | Nhóm | Số dư`).
  * On `Phiếu thu` / `Phiếu chi` tabs: Hide summary KPI strip; show 5-column table (`STT | Đối tác | Phân loại | Số tiền | Trạng thái`).
* **User actions**: Allocate `PT`/`PC` to one or many documents (leaving unallocated advance directly on `PT`); tag `unit` (`Vạn Phát` / `Máy thổi`); `accountant` posts regular `PT`/`PC` or drafts `customer_refund` `PC`; `director` approves `customer_refund` `PC`; authorized roles cancel erroneous vouchers with a required reason.

### 5.7 `/me` — `Công và lương` (`me`)
* **Job**: Let any employee open their phone and verify current pay-period days and salary payments.
* **Roles & Device**: All 7 roles (Phone `390px` + Desktop), read-only identical layout across roles.
* **Visible without clicking**: One hero summary card (`Kỳ hiện tại`, days worked, total paid) above a simple chronological list of `Phiếu chi` (`salary`) cards showing date, amount, and note.
* **User actions**: Read-only inspection (tap a voucher card if full note text is truncated).
