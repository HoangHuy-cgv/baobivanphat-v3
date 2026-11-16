# UI list, drawer & screen contract

Single source of truth for frontend layout, design tokens, shared UI primitives, and screen-by-screen specifications in Bao Bì Vạn Phát v3.
No UI screen, table, or drawer may invent columns, tabs, or chrome outside this contract.

Domain terms, states, and business rules follow [glossary.md](../business/glossary.md), [flow.md](../business/flow.md), [roles.md](../business/roles.md), [money.md](../business/money.md), [catalog.md](../business/catalog.md), and [decisions.tsv](../decisions.tsv).

---

## 1. Operating model & core design principles

### 1.1 Operating model
* **Target Audience:** 5–10 office desktop users processing 1–10 orders/day (`90%` of operations).
* **Desktop-First Mandate:** Primary viewport is `1920×1080` desktop (supported co giãn xuống `1024px`). Mobile viewports for desktop screens are explicitly delayed (`v3-order-centric-desktop-first-2026-11-10`). Floor roles (`warehouse`, `technician`) operate standalone micro-pages (`/floor/*`, `390×844`) without desktop sidebar. `390px` is the minimum supported width; nothing below `390px` is promised.

### 1.2 Core UI laws (Elon Musk minimalism & zero noise)
1. **Short-name only:** All UI surfaces, tables, headers, and drawers display short-name (`name`), never machine codes (`DH-`, `BG-`, `SP-`, `DT-`...) or legal `full_name` (sole exception: cylinder engraving code on `Trục in` requires machine code per `v3-codes-are-for-machines-2026-11-05`).
2. **Header brand de-duplication:** Drawer headers display only the clean entity short-name; never repeat `- Thương hiệu` in the header when the customer and brand are already declared in the drawer body.
3. **Borderless Status Badge (`StatusPill`):** Text color alone communicates state (`--success`, `--warning`, `--danger`, `--text-muted`). No border box/stroke, no background pill container, no bullet dot.
4. **Choice Controls (2–4 vs >5):**
   * **One line per control.** No secondary line under a title, table row, or field, and no label that repeats the value. A caption that wraps onto a second line is out.
   * **2–4 options:** Always use button choice groups (chips). Text on the button is the value; **zero external labels** above or beside.
   * **> 5 options:** Use dropdown select or picker.
5. **Guideline Inputs & Single-line line item adder:** Embedded label sits inside the field frame or along a bottom hairline; label stays fixed or disappears as user types text. Adding new items merges into 1 compact row: `[ Tên mẫu in / mô tả ]` + `[ SL dự kiến ]` + `[ + Thêm dòng ]`.
6. **Vietnamese Thousand Separators (`.`):** All numbers (quantities, prices, fees, amounts) MUST use Vietnamese thousand separators (`.` as thousand separator, e.g. `2.500.000`, `3.000`, `4.500`). Inputs must display with thousand separators and parse back cleanly.
7. **Inline Table Pricing:** When a role (Giám đốc, QLSX) enters prices or quantities for lines, the inputs belong directly inside the table columns (`MOQ`, `Đơn giá`) on each line item. Never create a detached/disconnected form box underneath when there are multiple lines.
8. **Dynamic 1-Tier Accessories:** Finishing accessories adapt dynamically to the selected pouch style (3–4 chips max: `Zipper bấm`, `Vòi`, `Rãnh xé`, `Lỗ treo`, `Băng keo dán`), eliminating redundant layers like "Miệng hở", "Không hàn dọc", or "Dập quai".
9. **Resilient Media / Artwork Preview:** Compact preview card with stand-up pouch SVG mockup fallback; never render an empty, broken dashed void.
10. **Progressive Drawer (540px, Zero Noise):** Show only fields and actions relevant to the current state. Inactive downstream stages and completed historical documents collapse into `<details>` or remain hidden until reached.

### 1.3 Six states, every screen

Every screen handles all six explicitly.

- **Happy path.** A create or edit updates the visible list without a manual reload.
- **Empty.** A meaningful Vietnamese message when zero rows match.
- **Pending.** Primary submit buttons lock while a request is in flight.
- **Refusal.** HTTP `400`/`403`/`409`/`423` render the mapped Vietnamese copy from `docs/business/glossary.md` §25, only when an action fails. No unsolicited Gate reminder banner in idle view.
- **Role and Gate.** Unauthorized actions are hidden or refused cleanly, `ScreenRefusal` covers forbidden URLs, and Gate validation runs silently until a premature click needs the refusal copy.
- **Viewport.** Zero horizontal overflow and zero page-level vertical scroll at `1920×1080`; zero horizontal overflow and `>= 48px` targets at `390×844` on `/floor/*` and `/me`.

### 1.4 Done for a screen

1. `pnpm check` exits 0.
2. Its `tests/e2e` spec passes, proving input, persisted state, a reopened read-only view, and each refusal.
3. A PNG and ARIA capture under `.audit/evidence/` at the viewport the screen ships for, with no text overlap and no untranslated label.

### 1.5 Screen approval status

Only the rows marked `approved` are signed off. A `rebuild` screen is judged against §1.2 items 3, 4 and 5 and the six states in §1.3, and it gets no new field, no polish and no new test until it is rebuilt.

| Screen or drawer | Route | Status | Note |
| :--- | :--- | :--- | :--- |
| `Danh mục` create, edit and view drawers | `/catalog` | approved | Every master tab. §5.5 owns their fields. |
| `Xin giá` create, edit and view drawers | `/quotations` | approved | `Chờ tính giá` and `Đã có giá`. §5.0B owns their fields. |
| `Danh mục` list page | `/catalog` | rebuild | The list above the approved drawers. |
| `Xin giá` list page | `/quotations` | rebuild | The list above the approved drawers. |
| `Đơn hàng` list page and drawers | `/sales` | rebuild | Not reviewed. |
| `Tài chính` | `/money` | rebuild | Not reviewed. |
| `Kho & Mua hàng` | `/inventory` | rebuild | Not reviewed. |
| `Công và lương` | `/me` | rebuild | Not reviewed. |
| `Sản xuất` | `/production` | rebuild | Not reviewed. |
| Floor phone pages | `/floor/*` | rebuild | Not reviewed. |

---

## 2. Design tokens baseline

Visual palette, typography, and geometry tokens live in one owner: [public.css](../../src/modules/platform/public.css) (VP Warm Dark). That file is the only stylesheet under `src/modules` allowed to declare a custom property; `scripts/check-architecture.mjs` rejects a `--name:` declaration in any other stylesheet, on any selector, because a declared custom property is inherited by the whole document.

| Token Group | Owning File | Tokens & Values | Agent Rule |
| :--- | :--- | :--- | :--- |
| **Surfaces** | `public.css` | `--canvas` (`#110f0d`), `--card` (`#161412`), `--section` (`#1a1714`), `--border` (`rgba(255, 255, 255, 0.08)`), `--border-hairline` (`rgba(255, 255, 255, 0.06)`) | Never use pure black (`#000`) or white surfaces in dark mode. |
| **Typography** | `public.css` | `"Be Vietnam Pro"` (`--font`); `--text-xl` (`20px` page title), `--text-lg` (`18px` drawer title), `--text-base` (`14px` body/table), `--text-compact` (`13px` hints/subtle) | All numeric quantities, currency `đ`, and dates must use `.num-tabular` (`tabular-nums`). |
| **Semantic & Actions** | `public.css` | `--primary` (`#2563eb`), `--brand` (`#ec1c24`), `--success` (`#34d399`), `--warning` (`#fbbf24`), `--danger` (`#f87171`) | Action buttons use primary/ghost; status text uses semantic tokens. |
| **Geometry** | `public.css` | `--radius-sm` (`4px`), `--radius-md` (`6px`), `--radius-lg` (`8px`), `--radius-xl` (`12px`), `--shadow-drawer` (`-4px 0 24px rgba(0, 0, 0, 0.6)`) | Controls take `--radius-sm`, panels `--radius-md`, and the drawer casts `--shadow-drawer`. Sidebar and drawer widths are literal lengths in the stylesheet, not tokens. |

---

## Reference sources

| Repository | Commit | License | What it informs |
| :--- | :--- | :--- | :--- |
| `github.com/twentyhq/twenty` | `96637fa9` | AGPL-3.0, with marked enterprise files and some packages under other terms | The embedded-label field system and the precedence rule where code on main wins on a value and the written rule wins on behaviour |
| `github.com/makeplane/plane` | `5bd6245` | AGPL-3.0 | The peek drawer over a dense list, and property dropdowns on a record |
| `github.com/satnaing/shadcn-admin` | `e16c87f` | MIT | The feature-folder layout, the data table with faceted filters, and the route tree |

The two AGPL repositories are read-only references. No file, component, stylesheet or token is copied from them into this repository, because this product is not distributed under AGPL. shadcn-admin is MIT and may be reused, but its tokens are replaced by §2.

§1.2 of this contract wins over every reference. A pattern on that screen that contradicts §1.2 is not adopted because a reference does it.

A reference informs a `rebuild` screen only. No `approved` screen changes because of it.

---

## 3. Shell navigation & layout structure

### 3.1 Sidebar & Dead-Nav rule
* Fixed left sidebar (`240px`).
* **Dead-Nav Hide Rule:** Sidebar renders only routes that are mounted, working, and permitted for the signed-in role (`v3-dead-nav-hidden-2026-11-10`).
* **Navigation Order (Top to Bottom):**
  1. `Danh mục` (`/catalog`): Giám đốc, QLSX, Kế toán, Kinh doanh (chỉ tab Đối tác).
  2. `Xin giá` (`/quotations`): Giám đốc, QLSX, Kinh doanh, Kế toán.
  3. `Đơn hàng` (`/sales`): Giám đốc, Kế toán, Kinh doanh, QLSX.
  4. `Kho & Mua hàng` (`/inventory`): Giám đốc, Kế toán.
  5. `Sản xuất` (`/production`): Giám đốc, QLSX.
  6. `Tài chính` (`/money`): Giám đốc, Kế toán.
  * *Footer:* Click tên nhân viên mở `Công và lương` (`/me`).

### 3.2 Authentication & refusal routes
* `/sign-in`: Centered card (`Số điện thoại`, `Mật khẩu`, `Đăng nhập`).
* `/change-password`: Enforced when `must_change_password` is active (`409`).
* `ScreenRefusal` (`403`): Direct unauthorized access renders `Không có quyền` + `Về trang chủ`.

---

## 4. Shared UI kit primitives

1. **`PageShell` & `Toolbar`:**
   * Tabs on left, search field + compact filter in center, at most 1 primary CTA button on right (`Thêm <đối tượng>` trên danh mục; `Tạo <chứng từ>` trên giao dịch; **không có tiền tố `+` trên nút chính**).
   * Secondary toolbar actions use `.button--secondary`.
2. **`FittedTable` & Sizing Modes:**
   * **No STT column, no machine codes:** Table opens directly with domain column (`Ngày` on transactions; entity short-name on masters).
   * **Two Sizing Modes (both wrapped in `overflow-x: auto`):**
     * `useFitPagination(active, watch)` ([fit-page.ts](../../src/modules/platform/views/fit-page.ts)): Fits rows dynamically to viewport height (`MIN_ROWS = 8`..`MAX_ROWS = 30`) with pagination footer (`Trước | Trang X / Y | Sau`).
     * `.table-wrap--scroll`: Sticky header with internal scroll for low-volume active queues (`Xin giá` -> `Chờ tính giá`; `Đơn hàng` -> `Đang xử lý`; `Kho & Mua hàng` -> `Chờ nhận & Giao`; `Sản xuất` -> `Bảng việc`).
3. **`StatusPill`:** Borderless colored text only.
4. **`AlertStrip`:** Single-phrase banner below header strictly for errors (`status >= 400`) or overpayment refund notice (`Cần hoàn khách`). Never show idle reminder warnings.
5. **`RecordDrawer` ([Drawer.tsx](../../src/modules/platform/views/Drawer.tsx)):**
   * Panel `540px` desktop right slide-over.
   * Header: 1 line (short-name title + `StatusPill` + optional `In` print + borderless `×`).
   * Body: Clean borderless blocks, 4-column item table, summary split with image, inline action strip.
   * Footer: Destructive button on left (`Hủy...`); ghost cancel + primary CTA on right.
6. **`CollapsibleGroup` (`<details>`):** Closed by default for historical or secondary info (`Chứng từ liên quan (n)`, `Trục in & Quy cách`, `Thông tin bổ sung`, `Lịch sử sửa (n)`).

---

## 5. Complete screen, tab & drawer contracts

### 5.0 `/`: role landing workspace
* **Job:** Route each role to its daily workspace.
* **Access:** All 7 roles. Office roles land on `Đơn hàng` (with role-scoped pending approval strip when count > 0). Floor roles redirect directly to phone routes.

### 5.0B `/quotations`: `Xin giá` (uncataloged specs pricing & conversion)
* **Job:** Dedicated inquiry hub for custom specs across `single_film_pouch`, `laminated_pouch`, and `laminated_roll` (`tui_ngcs` enters `Đơn hàng` directly).
* **Access:** `sales` (own book, creates specs, converts priced quotes), `workshop_manager` (prices specs, sets MOQ & tool fees, rejects), `accountant` (creates/converts), `director` (full access).
* **Tabs (3):**
  1. `Chờ tính giá` *(default, `.table-wrap--scroll`: `pending_price`)*
  2. `Đã có giá` *(`useFitPagination`: `priced`)*
  3. `Lịch sử` *(`useFitPagination`: `converted | rejected | expired | cancel`)*
* **Table Columns (7, no STT, no codes):** `Ngày | Khách hàng | Nhóm hàng | Kiểu in | Số dòng | Hạn xin giá | Trạng thái`
* **Drawer (`540px`):**
  * `create` / `edit` (`pending_price`):
    * Top product title input + `Khách hàng` | `Thương hiệu` row.
    * 3 group chips: `Túi màng đơn | Túi màng ghép | Cuộn màng ghép`.
    * 3-column chip grids: `Kiểu túi`, dynamic 1-tier accessories (3–4 chips max per pouch style, no redundant `Miệng hở` / `Dập quai`), `Kiểu in`, horizontal numeric size bar (`Dài | Rộng | Đáy | Hông mm │ Dày mic`).
    * **Single-row borderless FilmChip bar:** All 9 chips of 4 layers fit seamlessly on 1 line (`PET OPP │ AL MPET │ PA │ PE Sữa PE Trong CPP MCPP`). No redundant text box below.
    * Single compact adder row: `[ Tên mẫu in ]` + `[ SL dự kiến ]` + `[ + Thêm dòng ]`.
    * Added lines table (3 fixed columns): `Mẫu in (50%)` │ `SL dự kiến (25%)` │ `Đơn giá (25%, Chờ duyệt)`.
    * Bottom media box: centered `📷 + Thêm hình` trigger inside frame with stand-up pouch SVG mockup beside `Ghi chú` (`số màu in, số lượng khách cần, tiến độ...`).
  * `view`:
    * Header: Title (short-name without brand repetition) + `StatusPill` (borderless colored text) + `In` + `×`.
    * Borderless `SpecCockpit` metadata rows.
    * Middle split:
      * `pending_price` (QLSX/Director): Inline Pricing Table (`Mẫu in | SL dự kiến | MOQ input | Đơn giá input`) with thousand separators + compact artwork card + Tooling row (`Trục chưa VAT` & `SL trục`, or `Phí khuôn in`) + `✓ Duyệt giá` / `Từ chối`.
      * `priced` (Sales/Accountant/Director): 4-column read-only variant table + 5-row PriceBreakdown + `Chuyển thành đơn` (mints `SP-NNNNN` + draft `Đơn hàng`).

### 5.1 `/sales`: `Đơn hàng` (commercial centerpiece)
* **Job:** Central hub for cataloged, priced products: deposit collection (`draft`), Gate 1, route selection (`laminated_pouch`), PO/IN/SX/PX triggers, delivery tracking.
* **Access:** `director` (full), `accountant` (creates/edits before children, posts PT, triggers PO/IN, confirms PX), `sales` (own book, creates draft, submits Gate 1, drafts PT, view-only on PX), `workshop_manager` (selects `Tuyến`, triggers SX, never edits commercial prices).
* **Tabs (3):**
  1. `Đang xử lý` *(default, `.table-wrap--scroll`: `draft`, `sale`, and orders with `order_receivable > 0`)*
  2. `Hoàn thành` *(`useFitPagination`: `full` and `order_receivable === 0`)*
  3. `Đã hủy` *(`useFitPagination`: `cancel`)*
* **Table Columns (8, no STT, no codes):** `Ngày | Khách hàng | Thương hiệu (hoặc Tên hàng) | Số lượng | Trạng thái | Tổng cần thanh toán | Đã thu | Còn phải thu`
* **Drawer (`540px`):**
  * `view`:
    * Header: Khách hàng + `StatusPill` (`Chờ cọc | Nháp | Đã chốt | Đã giao đủ | Hoàn thành | Đã hủy`) + `In` + `×`.
    * 4-column `.drawer-lines-table` (`Tên sản phẩm | Số lượng | Đơn giá | Thành tiền`) + explicit tooling row.
    * `.summary-split`: image spans 5 money rows (`Tổng tiền | VAT 8% | Tổng cần thanh toán | Đã thu | Còn phải thu`). The image is the placeholder design thumbnail with a zoom lightbox; `no_print` hides the design block and the order type.
    * **State-driven progressive actions:**
      * If receivable remains: Inline 4-account receipt strip (`Sacombank | ACB | Vietcombank | Tiền mặt` + amount + `Lập phiếu thu`).
      * If `sale` + `laminated_pouch`: 3-button `Tuyến` selector (`Tự sản xuất | Kết hợp | Thương mại`).
      * Downstream triggers: Direct action buttons for `PO`, `IN`, `SX`, `PX` appear only when preconditions pass.
      * Completed: All historical vouchers collapse into `<details> Chứng từ liên quan (n)`.
  * `create` / `edit`: Follows v1 `OrderCreateDrawer`: Customer + Brand row, 4 product group buttons, 3 order type buttons, catalog picker, lines table, sample image beside money summary, note.

### 5.2 `/inventory`: `Kho & Mua hàng` (stock, purchasing & silk subcontracting)
* **Job:** Supplier purchasing (`PO`), goods receipt/delivery posting (`PN`/`PX`), stock balance, silk screen subcontracting (`IN`).
* **Access:** `accountant`, `director` (Thủ kho uses standalone `/floor/inventory` on phone).
* **Tabs (5, Desktop):**
  1. `Chờ nhận & Giao` *(default, `.table-wrap--scroll`)*: Open PO lines awaiting PN + sale orders ready for PX. Columns (6): `Ngày | Phân loại | Đối tác | Sản phẩm / Vật tư | Còn chờ | Trạng thái`.
  2. `Tồn kho & Sổ kho` *(`useFitPagination`)*: Sub-view toggle `Tồn kho | Sổ kho`, `Đơn vị` filter (`Vạn Phát | Máy thổi`), CTA `Xuất bán phế liệu` / `Điều chỉnh kiểm kê`.
  3. `Đơn mua hàng` *(`useFitPagination`)*: Columns (6): `Ngày | Nhà cung cấp | Nguồn | Sản phẩm / Vật tư | Tổng tiền | Trạng thái`.
  4. `Phiếu nhận & Giao hàng` *(`useFitPagination`)*: Columns (5): `Ngày | Loại chứng từ | Đối tác | Đơn vị | Trạng thái`.
  5. `Phiếu gửi in` *(`useFitPagination`)*: Columns (6): `Ngày | Khách hàng / Sản phẩm | Số lượng gửi | Đã trả tốt | Hư hỏng | Trạng thái`.
* **Drawers (`540px`):** Dedicated drawers for `PO`, `PN`, `PX`, `IN`, `Điều chỉnh kiểm kê`, `Xuất bán phế liệu`.

### 5.3 `/production`: `Sản xuất` (workshop board & work orders)
* **Job:** In-house converting work orders (`SX`), step scheduling, waste monitoring (> 2%).
* **Access:** `workshop_manager`, `director` (Kỹ thuật uses standalone `/floor/job` on phone).
* **Tabs (2, Desktop):**
  1. `Bảng việc` *(default, Kanban 5 cột: `Chờ nhận | Đã nhận | Đang làm | Tạm dừng | Xong`; hoặc List mode 7 cột)*.
  2. `Lệnh sản xuất` *(`useFitPagination`)*: Columns (6): `Ngày | Nguồn | Sản phẩm | Khách hàng | Số lượng | Trạng thái`.
* **Drawer (`540px`):** Work order `SX` form (spec, BOM issue preview, child `Bước làm` cards, `Duyệt / Xuất vật tư`).

### 5.4 `/money`: `Tài chính` (cash ledger, receivables & blowing machine)
* **Job:** Cross-order receipts (`PT`), supplier payments (`PC`), customer refunds, blowing machine monthly fund.
* **Access:** `accountant`, `director`.
* **Chrome & Tabs (4 KPI cards as switcher, `useFitPagination`):**
  1. `Phải thu`: 2-level expandable table (Level 1: Partner summary -> Level 2: unpaid orders list).
  2. `Phiếu thu`: `Ngày | Đối tác | Phân loại | Số tiền | Tài khoản | Trạng thái`. Toolbar: `Lập phiếu thu`.
  3. `Phiếu chi`: `Ngày | Đối tượng / Nội dung | Phân loại | Số tiền | Tài khoản | Trạng thái`. Toolbar: `Tạo phiếu chi`.
  4. `Máy thổi`: Monthly summary totals (`Doanh thu | Chi phí | Kết quả tháng | Quỹ Máy thổi`) + voucher list.
* **Drawer (`540px`):** Voucher `view`/`create`/`edit`, multi-document allocation picker, `Ghi sổ` / `Hủy phiếu`.
* **Deferred:** the `Phải trả` tab, the `Chia 50/50 kết quả tháng` CTA, and the settlement drawer stay out until purchase documents exist and the tab is in daily use.

### 5.5 `/catalog`: `Danh mục` (master data)
* **Job:** Clean master data maintenance: Partners, Products, Materials, Print Cylinders, Employees. `Sản phẩm` uses progressive disclosure and an inline BOM editor inside `ProductViewDrawer`.
* **Access:** `director`, `workshop_manager`, `accountant`, `sales` (`Đối tác` tab only, own customers).
* **Tabs (5, `useFitPagination`):**
  1. `Đối tác`: `Đối tác | Vai trò | Hình thức trả | Phụ trách | Trạng thái`.
  2. `Sản phẩm`: `Sản phẩm | Nhóm sản phẩm | Quy cách tóm tắt | Giá bán`.
  3. `Vật tư`: `Tên vật tư | Nhóm | Quy cách | Đơn vị tính`.
  4. `Trục in`: `Mã khắc trục | Sản phẩm | Khách hàng | Vị trí`.
  5. `Nhân viên`: `Tên ngắn | Số điện thoại | Vai trò | Trạng thái`.
* **Drawer (`540px`):** Single-column form, `.form-grid-2` for numeric pairs, `<details>` for secondary fields (`Tên pháp lý đầy đủ`, `Mã số thuế`, `Lịch sử sửa`). `Số làn` reads in Vietnamese and the product list carries no `Lanes` column; the `Nhân viên` tab carries the 1-click Director unlock control.

### 5.6 `/me`: `Công và lương` (personal salary payouts)
* **Job:** Read-only check of personal salary vouchers (`PC salary` posted) for the signed-in employee.
* **Access:** All 7 roles. Desktop inside `ShellLayout` via sidebar footer name.
* **Layout:** Hero card (current month total) + 4-column table (`Ngày | Số tiền | Tài khoản | Ghi chú`). Zero tabs, zero drawer. Read-only, `PC` `salary` rows in `posted` only; on a `390px` phone a row expands in place to show a long `Ghi chú`.

### 5.7 Floor micro-pages: `/floor/inventory` and `/floor/job`

* **`/floor/inventory`** (`warehouse`): no sidebar, zero prices, zero `IN`. 2 tabs (`Chờ nhận & Giao | Tồn kho`). A physical count saves strictly as `Nháp phiếu nhận` (`receipt_draft`), `Phiếu trả hàng` draft, or `Nháp phiếu giao` (`delivery_draft` with a `<= 5 MiB` photo) for `accountant`/`director` to post.
* **`/floor/job` and `/floor/job/:id`** (`technician`): no sidebar, zero prices. 0 tabs. Shows only the assigned `Bước làm` cards, with `Nhận thẻ`, `Tạm dừng`, `Tiếp tục`, `Báo số lượng`, `Hoàn thành bước`, and `Phế liệu kg`.
* Both open from a Telegram link or directly, and a `390px` phone is the only viewport they ship for.

---

## 6. Implementation checklist for layout agents

When building or modifying any screen in Bao Bì Vạn Phát v3, verify against these questions:
* [ ] Does the list hide machine codes and STT? (Only short-name and domain column open the row).
* [ ] Does `StatusPill` render colored text without a border box or bullet dot?
* [ ] Are 2–4 options displayed as button choices without redundant labels?
* [ ] Are > 5 options in a dropdown select/picker?
* [ ] Are numeric values and currency amounts formatted with `.num-tabular`?
* [ ] Is the drawer width fixed at `540px` with 1-line header and minimal progressive body?
* [ ] Does `pnpm check` exit `0` with zero lint/type errors and proof captured in `.audit/evidence/`?
