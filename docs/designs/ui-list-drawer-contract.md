# UI list, drawer & screen contract

Single source of truth for frontend layout, design tokens, shared UI primitives, and screen-by-screen specifications in Bao Bì Vạn Phát v3.
No UI screen, table, or drawer may invent columns, tabs, or chrome outside this contract.

Domain terms, states, and business rules follow [glossary.md](../business/glossary.md), [flow.md](../business/flow.md), [roles.md](../business/roles.md), [money.md](../business/money.md), [catalog.md](../business/catalog.md), and [decisions.tsv](../decisions.tsv).

---

## 1. Operating model & core design principles

### 1.1 Operating model
* **Target Audience:** the office desktop users in the operating scale owned by [business/README.md §1](../business/README.md) (`90%` of operations).
* **Viewport Mandate:** Primary viewport is `1920×1080` desktop (supported co giãn xuống `1024px`). Mobile viewports are in scope for every screen, desktop screens included (`v3-mobile-in-scope-2026-11-17`). Floor roles (`warehouse`, `technician`) operate standalone micro-pages (`/floor/*`, `390×844`) without desktop sidebar. `390px` is the minimum supported width; nothing below `390px` is promised.

### 1.2 Core UI laws (Elon Musk minimalism & zero noise)
1. **Short-name only (`name`) — MANDATORY FAIL RULE:** Every UI table cell, picker, header, and drawer line MUST display the short `name` only, never `full_name`, machine codes (`DH-`, `BG-`, `SP-`, `DT-`, `PO-`, `PN-`, `IN-`), or verbose concatenated specs that truncate with `...` (sole code exception: cylinder engraving code on `Trục in` per `v3-codes-are-for-machines-2026-11-05`). `full_name` and full purchasing specs belong strictly inside `<details>` or print sheets. Any violation is an automatic review/judge FAIL.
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
11. **Unslop Rule (Zero Explanatory Banners & Strict 1-Line Labels):** Never add decorative explanatory banners (e.g. 'BẢNG DUYỆT ĐƠN GIÁ XƯỞNG', 'NHẬP TRỰC TIẾP VÀO BẢNG'). Table headers must be short Vietnamese words (`Sản phẩm`, `Số lượng`, `Đơn giá`, `Thành tiền`), strictly on 1 line without wrapping. Customer notes render as simple text (`Ghi chú: <nội dung>`) without colorful container boxes or quote wrapping.
12. **Payment Summary Split (Artwork Spanning Money Breakdown):** Following the Drawer Đơn Hàng layout (`.order-summary`), the payment calculation block places the artwork thumbnail on the left, spanning/merging the entire height of the right-side money summary (`Tiền hàng`, `Trục in`, `VAT`, `Tổng cộng`). Never separate the thumbnail into a detached wide card.
13. **Column Headers Centered Directly Over Data — MANDATORY FAIL RULE:** Every table column header (`<th>`) MUST sit visually centered directly over the rendered data footprint of that column (never drifting to an empty far-left/far-right cell edge or sitting in whitespace away from data). Input-box columns center their header directly over the box. Any misalignment is an automatic review/judge FAIL.
14. **Borderless Row Rhythm (Single Section Dividers):** Detail property lists and inline BOM rows carry **zero** row-to-row horizontal rules; whitespace (`gap: 10px`) separates rows, and strictly one hairline (`var(--border-hairline)`) divides major sections so two adjacent horizontal lines never collide.
15. **Smart Date Format Everywhere — MANDATORY FAIL RULE:** Dates in the current calendar year MUST render as `dd/MM` (for example `18/11`); dates in any other year MUST render as `dd/MM/yyyy` (for example `18/11/2025`). This rule is mandatory across EVERY list table and EVERY drawer through one shared `formatSmartDate()` helper.

### 1.2B The 4 Strict Drawer Bans

Every Drawer layout across the system must strictly pass these 4 bans:
1. **Zero External Labels:** No `<label>` elements above or beside inputs and choice chips. Placeholders and button values are the only labels.
2. **Zero Secondary Lines:** Strictly one line per entity, line item, or data row. No subtitles, descriptions, or multi-line wraps.
3. **Zero Nested Boxes:** Tables, choice chips, and summaries sit directly on the drawer canvas (`var(--card)`). Never wrap sections inside nested card borders or secondary backgrounds.
4. **Zero Explanatory Titles:** No section headers like "NHÓM HÀNG", "KIỂU ĐƠN", "DÒNG SẢN PHẨM", or "THANH TOÁN". Context and placement convey meaning.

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

---

## 2. Design tokens baseline

Visual palette, typography, and geometry tokens live in one owner: [public.css](../../src/modules/platform/public.css) (VP Warm Dark). That file is the only stylesheet under `src/modules` allowed to declare a custom property; `scripts/check-architecture.mjs` rejects a `--name:` declaration in any other stylesheet, on any selector, because a declared custom property is inherited by the whole document.

| Token Group | Owning File | Tokens & Values | Agent Rule |
| :--- | :--- | :--- | :--- |
| **Surfaces** | `public.css` | `--canvas` (`#110f0d`, flat minimal dark surface with zero glow or grid overlay), `--card` (`#161412`), `--section` (`#1a1714`), `--border` (`rgba(255, 255, 255, 0.08)`), `--border-hairline` (`rgba(255, 255, 255, 0.06)`) | Never use pure black (`#000`) or white surfaces in dark mode. |
| **Typography** | `public.css` | `"Be Vietnam Pro"` (`--font`); `--text-xl` (`20px` page title), `--text-lg` (`18px` drawer title), `--text-base` (`14px` body/table), `--text-compact` (`13px` hints/subtle) | All numeric quantities, currency `đ`, and dates must use `.num-tabular` (`tabular-nums`). |
| **Semantic & Actions** | `public.css` | `--primary` (`#2563eb`), `--brand` (`#ec1c24`), `--success` (`#34d399`), `--warning` (`#fbbf24`), `--danger` (`#f87171`) | Action buttons use primary/ghost; status text uses semantic tokens. |
| **Geometry** | `public.css` | `--radius-sm` (`4px`), `--radius-md` (`6px`), `--radius-lg` (`8px`), `--radius-xl` (`12px`), `--shadow-drawer` (`-4px 0 24px rgba(0, 0, 0, 0.6)`) | Controls take `--radius-sm`, panels `--radius-md`, and the drawer casts `--shadow-drawer`. Sidebar and drawer widths are literal lengths in the stylesheet, not tokens. |

---

## Reference sources

| Repository | Commit | License | What it informs |
| :--- | :--- | :--- | :--- |
| `github.com/twentyhq/twenty` | `96637fa9` | AGPL-3.0, with marked enterprise files and some packages under other terms | The embedded-label field system, inline table editing, role-aware cell inputs, and the precedence rule where code on main wins on a value and the written rule wins on behaviour |
| `github.com/makeplane/plane` | `5bd6245` | AGPL-3.0 | The 540px peek drawer over a dense list, progressive action strip, and circular-hover close button |
| `github.com/satnaing/shadcn-admin` | `e16c87f` | MIT | The feature-folder layout, the data table with faceted filters, right-aligned tabular numbers with inline units, and the route tree |

The two AGPL repositories are read-only references. No file, component, stylesheet or token is copied from them into this repository, because this product is not distributed under AGPL. shadcn-admin is MIT and may be reused, but its tokens are replaced by §2.

### Reference findings & permanent UI rules:
1. **Table Structure Unification (`table.order-lines`):** Every drawer displaying line items (`Xin giá`, `Đơn hàng`) must organize lines in a proper semantic HTML `<table>` (`.order-lines`), mirroring Drawer Đơn hàng. Columns: `Mẫu in / Sản phẩm (left)` │ `Số lượng (right, num)` │ `Đơn giá (right, num)` │ `Thành tiền (right, num)`. Never use detached ad-hoc `div` lists.
2. **Field Rendering on Line Items (Authority defined in roles.md):**
   - On `Xin giá`, column `Đơn giá` renders static `Chờ duyệt` when awaits pricing, or direct inline inputs (`.field__input.num`) during workshop pricing approval per the `docs/business/roles.md §2` action matrix, row "Enter / reject price & MOQ on Xin giá".
   - On `Đơn hàng`, columns display fixed numeric amounts formatted with `.num-tabular`.
3. **Zero Noise & Peek Drawer (Plane):** Fixed 540px right panel with 3 immutable tiers (Header 1 row + circular hover close button, scrollable body, pinned footer). No heavy card containers around sections.

§1.2 of this contract wins over every reference. A pattern on that screen that contradicts §1.2 is not adopted because a reference does it.

---

## 3. Shell navigation & layout structure

### 3.1 Sidebar & Dead-Nav rule
* **Desktop (`>= 1024px`):** Slim fixed left sidebar (`200px`, `padding: 16px 12px`, `border-right: 1px solid var(--border-hairline)`), compact `16px` wordmark (`letter-spacing: 0.6px`), compact nav items (`padding: 8px 10px`, `gap: 10px`, `border: none`, `var(--text-compact)`), and monochrome quiet icons (`--text-faint` -> `--text-muted` on hover -> `--text` when active; zero per-module color overrides in the sidebar). Main content area uses `padding: 20px 32px 0`.
* **Mobile (`< 1024px`, down to `390×844`):** Shell switches to a vertical stack with a `50px` `.mobile-topbar` (left `36×36` hamburger toggle, Vạn Phát mark, active screen name, and signed-in employee name on the right) and `.shell__main` `padding: 10px 14px 0`. The sidebar slides out as a fixed `248px` drawer (`z-index: 250`, `--card` surface) above `.mobile-nav-backdrop` (`z-index: 240`) and closes on backdrop click or route selection.
* **Dead-Nav Hide Rule:** Sidebar renders only routes that are mounted, working, and permitted for the signed-in role (`v3-dead-nav-hidden-2026-11-10`).
* **Navigation Order (Top to Bottom):**
  1. `Danh mục` (`/catalog`).
  2. `Xin giá` (`/quotations`).
  3. `Đơn hàng` (`/sales`).
  4. `Mua hàng` (`/purchase`, planned).
  5. `Kho` (`/inventory`).
  6. `Sản xuất` (`/production`, not mounted yet).
  7. `Tài chính` (`/money`).
  8. `Máy thổi` (`/blowing`).
  * *Footer:* Click tên nhân viên mở `Công và lương` (`/me`).

Which role opens each hub is [roles.md §3](../business/roles.md); this list owns the order, the label, and the chrome.

### 3.2 Authentication & refusal routes
* `/sign-in`: Centered card (`Số điện thoại`, `Mật khẩu`, `Đăng nhập`).
* `/change-password`: Enforced when `must_change_password` is active (`409`).
* `ScreenRefusal` (`403`): Direct unauthorized access renders `Không có quyền` + `Về trang chủ`.

---

## 4. Shared UI kit primitives

1. **`PageShell`, `Toolbar` & Segmented Filters:**
   * Tabs on left (`.tabs` without a full-width `border-bottom`; only `.tabs__tab[aria-selected="true"]` keeps the `2px` `--primary` underline), search field (`36px`) + compact segmented filter strip (`.seg-group` / `.seg-btn`, `height: 28px`, subtle pill container with `aria-pressed="true"` highlight) in center, at most 1 primary CTA button on right (`36px` toolbar height; `Thêm <đối tượng>` trên danh mục; `Tạo <chứng từ>` trên giao dịch; **không có tiền tố `+` trên nút chính**).
   * Secondary toolbar actions use `.button--secondary`.
2. **`FittedTable` & Sizing Modes:**
   * **No STT column, no machine codes:** Table opens directly with domain column (`Ngày` on transactions; entity short-name on masters).
   * **Borderless flat tables:** `.catalog-table-wrap` renders directly on the flat canvas with zero outer card box. `thead th` stays quiet (`--text-faint`, `--text-sm`, `--weight-medium`, zero `border-bottom`); `1px solid var(--border-hairline)` separates `tbody` data rows only, with subtle hover (`rgba(255, 255, 255, 0.028)`). Proportional column widths prevent trailing right gaps; `.num` right-aligns `tabular-nums` cells/headers and `.center` centers column alignment.
   * **Two Sizing Modes (both wrapped in `overflow-x: auto`):**
     * `useFitPagination(active, watch)` ([fit-page.ts](../../src/modules/platform/views/fit-page.ts)): Fits rows dynamically to viewport height (`MIN_ROWS = 8`..`MAX_ROWS = 30`) with pagination footer (`Trước | Trang X / Y | Sau`).
     * `.table-wrap--scroll`: Sticky header with internal scroll for low-volume active queues (`Xin giá` -> `Chờ tính giá`; `Đơn hàng` -> `Đang xử lý`; `Mua hàng` -> all 3 active tabs so multi-line `PO`s never split across pages; `Sản xuất` -> `Bảng việc`). Paginated hubs (`Danh mục`, `Tài chính`, `Máy thổi`, `Kho`) use `useFitPagination` with zero page scroll and zero internal table scroll.
3. **`StatusPill`:** Borderless colored text only.
4. **`AlertStrip`:** Single-phrase banner below header strictly for errors (`status >= 400`) or overpayment refund notice (`Cần hoàn khách`). Never show idle reminder warnings.
5. **`RecordDrawer` & Drawer Chrome Contract ([Drawer.tsx](../../src/modules/platform/views/Drawer.tsx), single CSS owner in [public.css](../../src/modules/platform/public.css)):**
   * Panel `540px` desktop right slide-over. No module stylesheet outside `src/modules/platform/public.css` may style `.drawer-backdrop`, `.drawer-panel`, `.drawer-header`, `.drawer-header__close`, `.drawer-footer`, or `.button--*` (enforced by `scripts/check-architecture.mjs#drawer-chrome`). Drawer JSX views never render `"Hủy bỏ"`, dead `.drawer-footer--right`, or `action/close` (`Đóng`) inside `.drawer-footer` (enforced by `scripts/check-architecture.mjs#drawer-footer-hygiene`).
   * **Header (1 line) — MANDATORY CONSISTENCY RULE:** Entity short-name title + borderless colored `StatusPill` + optional **shared borderless transparent 40×40px printer SVG icon button** (identical to `/sales` `.sales-print`, zero border, zero background, zero `"In"` text, `color: var(--text-muted)`, hover `color: var(--text)` — **never a custom bordered text `[ In ]` button; violation is FAIL**) + **circular muted close button** (`.drawer-header__close`: `32×32px`, `border-radius: 50%`, `16×16` SVG `strokeWidth={2}`, `color: var(--text-muted)`, hover `background: var(--hover); color: var(--text)` — **never red / `var(--danger)`**).
   * **Body:** Clean borderless blocks, 4-column item table, summary split with image, inline action strip.
   * **Footer (`.drawer-footer`, pinned, `padding: 12px 24px`, button height `36px`, `font-size: var(--text-compact)`):**
     * **Alignment & Visibility:** Default `justify-content: space-between; gap: 8px`. Every form drawer (`create`/`edit`) places `Hủy` (`.button--ghost`) on the **left** and the primary CTA (`.button--primary`) on the **right**. Every view drawer places destructive actions (`Hủy đơn`, `Hủy phiếu`, `Ngưng dùng`, `Cho nghỉ` — `.button--danger`) on the **left** and primary/secondary actions (`.button--primary` / `.drawer-footer__actions`) on the **right**. View drawers NEVER render a `Đóng` button in the footer (close strictly via header `×` button or backdrop click) and omit `.drawer-footer` completely when zero actions are available. A lone destructive action stays on the left; a lone primary action or `.drawer-footer__actions` group anchors to the right.
     * **Label distinction (`Hủy` vs `Hủy <chứng từ>`):** `Hủy` (`action/cancel`, `.button--ghost`, muted borderless) discards an unsaved form or aborts an inline confirmation strip with zero DB mutation. `Hủy đơn` / `Hủy phiếu` / `Hủy báo giá` (`.button--danger`, red outline) performs an irreversible state transition to `cancel` on a persisted record and always names the target document to prevent accidental clicks.
     * **Button tiers:**
       * `.button--ghost` (dismiss/cancel — strictly `action/cancel` `"Hủy"`, never `"Hủy bỏ"`): borderless (`border: 1px solid transparent`), `background: transparent`, `color: var(--text-muted)`, hover `background: var(--hover); color: var(--text)`.
       * `.button--secondary` (non-primary stateful submit like `Phân bổ`, `Lưu định mức`, or `Sửa` alongside a primary CTA): `background: var(--section)`, `border: 1px solid var(--border)`, `color: var(--text)`.
       * `.button--primary`: `background: var(--primary)`, `color: var(--primary-fg)` (max 1 per footer).
       * `.button--danger` (left side of view footer only): `background: transparent`, `border: 1px solid var(--danger-border)`, `color: var(--danger)`, hover `background: var(--danger-wash)`.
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
* **Canonical 3 Drawers (`540px` Desktop Right Slide-over, Zero Noise):**
  * **1. CREATE (Tạo mới xin giá):**
    * *Định danh:* Tên sản phẩm ở bước này chỉ là mô tả yêu cầu (vd: `Túi Bún Bò`), **chưa tạo mã `SP-NNNNN`** trong danh mục để tránh rác hệ thống. Không có dòng phụ thương hiệu hay mẫu in thừa.
    * *Khách hàng & Thương hiệu:* Hiển thị phẳng (`Công ty TNHH Thực phẩm Hương Việt` | `Hương Việt`), tuyệt đối không dùng badge "CỐ ĐỊNH" gây co cụt text.
    * *Đóng gói miệng vs Phụ kiện:*
      * **Kiểu đóng gói miệng (Closure - Mặc định `Miệng hở`, chọn tối đa 1):** `Zipper bấm` | `Gắn vòi` (tối đa 1 chip mang `is-on`, bấm lại chip đang bật để quay về `Miệng hở`, các chip còn lại giữ kiểu nghỉ, không tối màu).
      * **Phụ kiện kèm theo (Features - Chọn nhiều):** `Rãnh xé` | `Lỗ treo` (bật/tắt độc lập).
    * *Thanh chất liệu 1 dòng phẳng (Borderless 1-line bar, zero text rác):*
      * Túi màng ghép: 4 tầng cấu trúc 9 chip (`PET` `OPP` │ `AL` `MPET` │ `PA` │ `PE Sữa` `PE Trong` `CPP` `MCPP`) trên **đúng 1 dòng đơn**, không wrap rớt dòng, không dùng label tiêu đề hay text ghi chú thừa.
      * Túi màng đơn: 5 chất liệu chuẩn ngành chọn 1 duy nhất (`HD`, `PP`, `PE`, `OPP`, `HDPE`).
    * *Bảng sản phẩm:* Bảng 3 cột phẳng (`Sản phẩm` | `Số lượng` | `Đơn giá`). Cột đơn giá hiển thị `Chờ duyệt` (vàng hổ phách).
    * *Footer:* `Hủy` (trái) | `Gửi tính giá →` (phải, theo §4.5).
  * **2. EDIT (Sửa & Duyệt giá xưởng):**
    * *Unslop triệt để:* Gỡ bỏ toàn bộ banner giải thích, viền hộp thừa.
    * *Cockpit thông số kỹ thuật:* 2 dòng text nhẹ nhàng tóm tắt quy cách và màng: `Túi đáy đứng Zipper · 220 × 150 × 40 mm · 80 mic` │ `PET / MPET / PE Sữa · In trục 3 màu (chưa có trục)`.
    * *Ghi chú kinh doanh:* Text phẳng `Ghi chú: <nội dung>` không viền hộp.
    * *Bảng duyệt giá dạng inline table (Twenty pattern):* 4 cột (`Sản phẩm` | `Số lượng` | `Đơn giá` | `Thành tiền`).
      * Các trường nhập liệu số lượng (MOQ) và đơn giá hiển thị trực tiếp trên dòng sản phẩm cho vai trò có thẩm quyền duyệt giá xưởng (`roles.md §2` action matrix, dòng "Enter / reject price & MOQ on Xin giá").
    * *Khung thanh toán 2 cột (Merged Image Column):*
      * Cột trái: Khung ảnh mẫu in merge trọn vẹn chiều cao các dòng tiền.
      * Cột phải: Tiền hàng, đơn giá trục (`1.800.000 đ`), VAT (8%), và `Tổng cộng` xanh ngọc.
    * *Footer:* `Từ chối` (đỏ nhẹ) | `Duyệt giá ✓` (xanh ngọc).
  * **3. VIEW (Xem chi tiết khi Đã có giá & Chuyển đơn):**
    * *Header:* Tên khách hàng + badge `Đã có giá` + nút `In` (Print) + nút `✕`.
    * *Read-only cockpit:* Thông số kỹ thuật 2 cột phẳng, không đóng khung thừa.
    * *Bảng sản phẩm read-only:* 4 cột hiển thị số lượng, đơn giá xưởng đã duyệt, và thành tiền từng mẫu in.
    * *Khung thanh toán:* Hiển thị chi tiết tiền hàng, phí trục (`Trục (3 cây × 1.800.000): 5.400.000 đ`), VAT 8% và Tổng tiền.
    * *Lịch sử thay đổi:* Collapsible `<details>` ghi nhận thời gian và người duyệt giá.
    * *Footer:* `Hủy báo giá` | CTA chính nổi bật: **`Chuyển thành đơn hàng →`** (Chính thức mint mã `SP-NNNNN` vào danh mục sản phẩm, tạo Đơn hàng nháp và chuyển thẳng sang `/sales`).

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
    * Header: Customer short-name + borderless `StatusPill` (`Chờ cọc | Nháp | Đã chốt | Đã giao đủ | Hoàn thành | Đã hủy`) + printer icon button + circular close `×`.
    * 4-column `.order-lines` (`Sản phẩm | Số lượng | Đơn giá | Thành tiền`) with headers matching column data alignment (left text, right numbers) + dashed tooling row when `toolAmount > 0`.
    * `.order-summary`: artwork thumbnail (pouch SVG fallback + zoom lightbox) spans 5 money rows (`Tổng tiền | VAT 8% | Tổng cần thanh toán | Đã thu | Còn phải thu`), zero nested boxes; `no_print` hides the design block.
    * **State-driven progressive actions (obeying §1.2B — zero external labels, zero nested boxes):**
      * **Receipt strip (PA-Thu 3 + PA-Thu 2):** Inline `+ Thu tiền` toggle beside `Còn phải thu` (auto-open on `Chờ cọc`, collapsed by default on `Đã chốt`). Expands 4 account chips (`Sacombank | ACB | Vietcombank | Tiền mặt`) + quick-fill pills (`Cọc 50%` / `Thu đủ`) + thousand-separated `.unit-box` (`đ` inside box) + `Lập phiếu thu`.
      * **Route selector (`Tuyến`):** Rendered strictly when `role ∈ {director, workshop_manager}` AND `state === "sale"` AND `productGroup === "laminated_pouch"` AND unlocked (before live `PO`/`SX`); 3 chips (`Tự sản xuất | Kết hợp | Thương mại`), zero external label. Fixed-flow groups (`tui_ngcs`, `single_film_pouch`, `laminated_roll`), draft orders, and non-routing roles skip it completely; locked routes show read-only inside `<details> Trục in & Quy cách`.
      * Secondary metadata (`Chứng từ liên quan`, `Trục in & Quy cách` without raw `DH-` code, `Lịch sử sửa`) collapse into `<details>`.
  * `create` / `edit`: Zero-noise form obeying §1.2B (zero external labels, zero secondary lines, zero nested card boxes, short-name only on customer and product pickers): Customer + Brand row -> 4 product group chips (`Túi NGCS`, `Túi màng đơn`, `Túi màng ghép`, `Cuộn màng ghép`) -> 4 print/order-type chips (`In mới`, `Tái bản`, `Tái bản chỉnh sửa`, `Không in`; selecting `Không in` filters catalog to unprinted items and hides artwork/tooling) -> single-line catalog product adder placed above the table -> 3-column lines table with aligned headers (`Sản phẩm | Số lượng | Đơn giá`, hiding line total since money breakdown computes live below; thousand-separated inputs sized to fit `999.999` with spinner arrows hidden and inline unit suffix inside the input box: `túi`, `kg`, `m`, `đ`; unit prices freeze read-only on `sale` edits) -> 2-column payment split (artwork thumbnail spanning money rows) -> note input (+ mandatory `Lý do sửa` input on `sale` edits).

### 5.2 `/purchase`: `Mua hàng` (purchasing, receiving & silk subcontracting)
* **Job:** Order-linked (`origin=order`) and stock (`origin=stock`) multi-line purchase orders (`PO`, fixed 8% VAT, `Vạn Phát` / `Máy thổi` unit), Desktop 1-step goods receiving (`PN`) and phone-draft approval, dedicated `Phiếu trả hàng` drawer (with mandatory R2 proof photo), and silk screen subcontracting (`IN` with mixed `túi`/`kg` A5 dispatch slip using `product.silk_print_price` from `/catalog`). Also triggered via the `Tạo đơn mua` shortcut inside the `/sales` order drawer.
* **Access:** `accountant`, `director`.
* **Tabs (Strictly 3 active-work tabs, `.table-wrap--scroll` sticky header with zero page scroll so multi-line `PO`s never split across pages, zero `Lịch sử` tab, zero `Hoàn thành`/`Đã hủy` filter clutter, zero machine codes, zero `+` prefix on CTAs):**
  1. `Mua theo đơn` *(default)*: Confirmed sales orders awaiting `PO` + active order-linked `PO`s (`Đã đặt`, `Nhận một phần`). Active-only filter strip: `Tất cả | Chờ đặt mua | Đã đặt | Nhận một phần`. Uses flat line-by-line grouped table (Option B2): every line of a multi-line `PO` renders directly on the table so staff scan all items immediately (line 2+ omits repeated `Ngày`, `Nhà cung cấp`, `Tổng tiền`, `Trạng thái`), with a minimal `4px` horizontal progress bar in `Tiến độ nhận`. Columns (6): `Ngày | Nhà cung cấp | Đơn hàng / Sản phẩm | Tiến độ nhận | Tổng tiền | Trạng thái`.
  2. `Gia công in lụa`: Zero search box, zero sub-filter split. Lists all silk-screen orders newest-first in one unified table with multi-select checkboxes on pending rows and primary `Tạo phiếu gửi in` CTA. Zero redundant `Cỡ / Nhóm` column. Columns (8): `[Checkbox] | Ngày | Khách hàng | Sản phẩm / Thương hiệu | Số lượng | Đơn giá | Thành tiền | Trạng thái`. `Đơn giá` pulls automatically from `product.silk_print_price` in `/catalog` for `tui_ngcs`, and accepts manual per-kg entry for `single_film_pouch`.
  3. `Mua vật tư kho`: Active stock `PO`s using the same flat line-by-line grouped table (Option B2) + `4px` horizontal progress bar, with unit filter (`Tất cả | Vạn Phát | Máy thổi`) and primary `Tạo đơn mua` CTA. Columns (6): `Ngày | Nhà cung cấp | Đơn vị | Vật tư | Tiến độ nhận | Tổng tiền`.
* **Drawers (`540px`, obeying §1.2B & mandatory shared borderless printer SVG icon):**
  * `PO` create/edit (`Update Items` before any posted `PN`, mandatory `Lý do sửa`).
  * `PO` view with inline 1-step `Nhập kho` (`PN`, unit price locked to `PO`), `Chốt nhận đủ` short close (cancelling the unreceived remainder completely so payable settles strictly on actual received quantity), and `Trả hàng` trigger.
  * Dedicated **`Phiếu trả hàng` (`is_return`) 540px Drawer** (separate from `PO` view drawer): received lines with return quantity input, deducted amount including 8% VAT, 3 reason chips (`Sai quy cách | Hư hỏng | Lỗi in`), and mandatory Cloudflare R2 proof photo (`<= 5 MiB`).
  * `IN` create (mixed `túi` + `kg` lines, auto-filled `product.silk_print_price` on `tui_ngcs`, manual per-kg price on `single_film_pouch`, printable A5 slip), `IN` view/return (`Đã trả tốt` + `Hư hỏng`, ex-VAT 0% payable).

### 5.2B `/inventory`: `Kho` (stock balances, ledger, delivery & counts)
* **Job:** Real-time stock balance (`Tồn đầu kỳ | Nhập trong kỳ | Xuất trong kỳ | Tồn kho | Đang đặt NCC`), append-only stock ledger (`Sổ kho`), delivery note posting (`PX`), optional stock count approval (`Điều chỉnh kiểm kê`), and scrap sale (`Xuất bán phế liệu`).
* **Access:** `accountant`, `director` (Thủ kho uses standalone `/floor/inventory` on phone).
* **Tabs (Desktop, `useFitPagination`):**
  1. `Tồn kho`: Group filter (`Túi NGCS | NVL & Phụ kiện | Phế liệu`), `Đơn vị` filter (`Vạn Phát | Máy thổi`), CTAs `Điều chỉnh kiểm kê` / `Xuất bán phế liệu`.
  2. `Sổ kho`: Chronological append-only `stock_ledger_entry` movements.
  3. `Giao hàng`: Ready-to-deliver orders and `PX` delivery notes / `Phiếu thu hồi hàng`.

### 5.3 `/production`: `Sản xuất` (workshop board & work orders)
* **Job:** In-house converting work orders (`SX`), step scheduling, waste monitoring (> 2%).
* **Access:** `workshop_manager`, `director` (Kỹ thuật uses standalone `/floor/job` on phone).
* **Tabs (2, Desktop):**
  1. `Bảng việc` *(default, Kanban 5 cột: `Chờ nhận | Đã nhận | Đang làm | Tạm dừng | Xong`; hoặc List mode 7 cột)*.
  2. `Lệnh sản xuất` *(`useFitPagination`)*: Columns (6): `Ngày | Nguồn | Sản phẩm | Khách hàng | Số lượng | Trạng thái`.
* **Drawer (`540px`):** Work order `SX` form (spec, BOM issue preview, child `Bước làm` cards, `Duyệt / Xuất vật tư`).

### 5.4 `/money`: `Tài chính` (cash ledger, receivables, payables & accounts)
* **Job:** Cross-order receipts (`PT`), supplier payments (`PC`), customer refunds, receivables tracking, and financial accounts.
* **Access:** `accountant`, `director`.
* **Chrome & Tabs (4 single-label + single-value KPI cards as switcher, `useFitPagination`, borderless flat tables):**
  * KPI colors match drawer and operator semantics with strictly one label and one value (no secondary caption line): `Sổ quỹ` (`cashbook`) amber (`--warning`), `Phải thu` (`receivable`) blue (`--primary-text` / `--primary`), `Phải trả` (`payable`) red (`--danger` / `--danger-wash`), `Tài khoản` (`accounts`) green (`--success` / `--success-wash`).
  * Ledger status filters render as a compact `.seg-group` / `.seg-btn` strip alongside the search box and `36px` primary CTA (`Lập phiếu`, no `+` prefix).
  * Tables inherit the borderless flat `overflow-y: hidden` fit-paginated wrap (zero outer card border, zero internal scroll) with proportional `<colgroup>` columns and `.num` tabular right-alignment across currency columns.
  1. `Sổ quỹ`: 7 columns (`Ngày | Loại | Đối tượng / Nội dung | Phân loại | Thu | Chi | Trạng thái`). Status filter strip (`Tất cả | Nháp | Chờ duyệt | Đã ghi sổ | Đã hủy`) and direction filter strip (`Tất cả | Thu | Chi`).
  2. `Phải thu`: 6 columns aligned-expand table (`Khách hàng / Đơn hàng | Chính sách / Giao hàng | Tổng cần thanh toán | Đã thu | Còn phải thu | Hóa đơn`). Child row: `↳ date + summary`, interactive invoice checkbox toggle. Zero raw `DH-` codes in lists.
  3. `Phải trả`: 6 columns aligned-expand table (`Nhà cung cấp / Chứng từ | Chính sách / Nhận hàng | Tổng cần trả | Đã trả | Còn phải trả | Hóa đơn`). Groups one row per `PO` (from `ordered` onward, 8% VAT, interactive `Hóa đơn` checkbox) and `IN` (0% ex-VAT on good returned output). Renders clean empty state when no purchase/silk documents exist yet and KPI card shows `"—"`.
  4. `Tài khoản`: 5 columns expandable table (`Tài khoản | Số dư | Thu trong kỳ | Chi trong kỳ | Số chứng từ`). Expands to show posted vouchers and transfers sorted newest first.
* **Drawer (`540px`, obeying §1.2B — zero external labels, zero secondary lines, zero nested boxes, zero explanatory titles, Rule 6 thousand separators, Rule 14 borderless row rhythm):**
  * `compose` (`Lập phiếu`): 3-tier drawer (`drawer-header`, scrollable `drawer-form__body`, pinned `drawer-footer` with `Hủy` on the left and primary CTA on the right per §4.5). Document switcher renders 3 equal-width semantic chips: `Phiếu thu` (`--primary` blue), `Phiếu chi` (`--danger` red), `Chuyển quỹ` (`--primary` blue; separate `cash_transfer` internal-transfer document matching ERPNext/Odoo `Internal Transfer`, never a payment subcategory). **Explicit Rule 4 exception:** both `Phiếu thu` (6 categories including `supplier_refund` `331 NCC hoàn tiền` with a required supplier picker and no allocation) and `Phiếu chi` (14 categories) render as a compact 3-column clickable chip grid showing the Thông tư 99/2025/TT-BTC reference account code as a muted display note beside each glossary label (`131 Thu khách`, `331 Trả tiền NCC`, etc.; display note only with no GL/journal per `docs/business/money.md`). Counterparty pickers adapt dynamically to `categorySpec(kind, category).party` (`customer`, `supplier`, `employee`, `employee_optional`, `partner_optional`, or hidden for `none`). Account (`Sacombank | ACB | Vietcombank | Tiền mặt`) and unit (`Vạn Phát | Máy thổi`) use equal-width chip rows; `transfer` stacks source and destination 4-chip rows around a centered `↓` flow arrow. All money inputs use `.money-unit-box` with Vietnamese thousand separators (`.`) and inline `đ` suffix. Open-order allocations on `customer_receipt` sit in a borderless list below a single hairline with clickable remaining-receivable quick-fill and compact `đ` inputs.
  * `view` (`LedgerDrawer`): Header displays clean subject short-name (partner, employee, or note fallback, never raw `PT-`/`PC-` code) + borderless semantic `StatusPill` (`Đã ghi sổ` `--success`, `Nháp` / `Chờ duyệt` `--warning`, `Đã hủy` `--danger`). Body uses single-column borderless `.money-spec-grid` (`[Label | Value]`, right-aligned `.num-tabular`, zero row-to-row dividers, Rule 14) displaying `<accountCode> · <label>` for `Phân loại` and `Số tiền` colored green `+` for receipts (`receive`) and red `-` for payments (`pay`). When unallocated balance allows allocation, one flat inline strip (`[ Đơn hàng | Số tiền đ | Phân bổ ]`) sits below a single hairline. Single pinned `.drawer-footer` places `Hủy phiếu` on the left (progressively expanding an inline reason bar on click) and `Ghi sổ` on the right (no `Đóng` button in footer, and omit `.drawer-footer` when read-only per §4.5).

### 5.5 `/blowing`: `Máy thổi` (blowing machine hub)
* **Job:** Standalone hub tracking blowing machine monthly revenue, costs, 50/50 operating result, and fund balance.
* **Access:** `accountant`, `director`.
* **Toolbar:** Month `<select>` (`Tháng`), `SearchField`, single primary CTA `Lập phiếu` (`defaultUnit="blowing_machine"`).
* **4 Static KPI Cards:** `Doanh thu` (blue `--primary-text`), `Chi phí` (red `--danger`), `Kết quả tháng` (amber `--warning`), `Quỹ Máy thổi` (green `--success`). Strictly 1 label + 1 value per card.
* **Table (6 columns, flat borderless):** `Ngày | Nội dung | Phân loại | Thu | Chi | Tài khoản`. Clicking a row opens `BlowingDrawer`.

### 5.6 `/catalog`: `Danh mục` (master data)
* **Job:** Clean master data maintenance: Partners, Products, Materials, Print Cylinders, Employees. `Sản phẩm` uses progressive disclosure and an inline BOM editor inside `ProductViewDrawer`.
* **Access:** `director`, `workshop_manager`, `accountant`, `sales` (`Đối tác` tab only, own customers).
* **Tabs (5, `useFitPagination`):**
  1. `Đối tác`: `Đối tác | Vai trò | Hình thức trả | Phụ trách | Trạng thái`.
  2. `Sản phẩm`: `Sản phẩm | Nhóm sản phẩm | Quy cách tóm tắt | Giá bán` (for `tui_ngcs`, product view/edit drawers also display `Giá in lụa` `silk_print_price` alongside `Giá bán` `selling_price`, which already includes silk printing for customers).
  3. `Vật tư`: `Tên vật tư | Nhóm | Quy cách | Đơn vị tính`.
  4. `Trục in`: `Mã khắc trục | Sản phẩm | Khách hàng | Vị trí`.
  5. `Nhân viên`: `Tên ngắn | Số điện thoại | Vai trò | Trạng thái`.
* **Drawer (`540px`, obeying §1.2B — zero external labels, zero secondary lines, zero nested boxes, zero explanatory titles):**
  * `view`: Single-column borderless `.catalog-spec-grid` (one `[Label | Value]` pair per row across the full `540px` width, zero row dividers, strictly one hairline between sections per Rule 14) hiding raw machine codes (`DT-`, `SP-`, `VT-`, `NV-`; sole exception: `Mã khắc trục` on `Trục in` per `v3-codes-are-for-machines-2026-11-05`). Partners display 3 payment modes (`Trả trước`, `Trả sau`, `Công nợ`) and optional `Người liên hệ`, `Số điện thoại liên hệ`, `Địa chỉ nhận hàng`; secondary legal metadata (`Tên pháp lý`, `Mã số thuế`) collapses into `<details className="catalog-details">`. Materials display populated group-scoped structured attributes (`Khổ`, `Độ dày`, `Loại vật tư`, `Quy cách (kg)`, `Tỷ lệ / ghi chú`, `Kích thước`, `Màu vật tư`, `Dài/Rộng/Cao`, `Lớp`) and collapse `Tên đầy đủ` into `<details>`. `ProductViewDrawer` embeds the flat borderless inline `BomPanel` (single-layer PA2 target with compact `92px` quantity box so material short-names fit untruncated).
  * `create` / `edit`: Flat zero-external-label `.field__input` / `.catalog-unit-box` controls arranged in `.catalog-grid-2` pairs, equal-width `.option-btn` choice chips for roles and product features, and `button--ghost` cancel + `button--primary` submit footer. Partner forms expose all 3 payment modes (locking `silk` suppliers to `Công nợ`) plus contact name, phone, and shipping address. Material forms expose optional `Tên đầy đủ` and adapt structured attribute inputs dynamically to the selected `material_group` (`film`, `chemical`, `accessory`, `packaging`, `scrap`). Print-tool forms offer strictly the 4 tracked locations (`Vạn Phát`, `Trang Tín`, `Kiến Tâm`, `Tuệ Nhi`; no `at_customer`). On `ProductForm` edit, the immutable structural identity specs (`Nhóm sản phẩm`, `Kiểu in`, `Kiểu túi`, `Hàn dọc`, `Miệng`, `Quai`, plus `Khách hàng` and `Tính năng` when set) render read-only in a borderless 3-row × 2-column `.catalog-fixed-grid` above the editable fields, and `PATCH` omits immutable structural keys. `Số làn` reads in Vietnamese and the product list carries no `Lanes` column; the `Nhân viên` tab carries the 1-click Director unlock control.

### 5.7 `/me`: `Công và lương` (personal salary payouts)
* **Job:** Read-only check of personal salary vouchers (`PC salary` posted) for the signed-in employee.
* **Access:** All 7 roles. Desktop inside `ShellLayout` via sidebar footer name.
* **Layout:** Hero card (current month total) + 4-column table (`Ngày | Số tiền | Tài khoản | Ghi chú`). Zero tabs, zero drawer. Read-only, `PC` `salary` rows in `posted` only; on a `390px` phone a row expands in place to show a long `Ghi chú`.

### 5.8 Floor micro-pages: `/floor/inventory` and `/floor/job`

* **`/floor/inventory`** (`warehouse`): no sidebar, zero prices, zero `IN`. 2 tabs (`Chờ nhận & Giao | Tồn kho`). A physical count saves strictly as `Nháp phiếu nhận` (`receipt_draft`) or `Phiếu trả hàng` draft for `accountant`/`director` to post. Attaching the signed-slip photo at the [flow.md §4.1](../business/flow.md) size limit on `Nháp phiếu giao` (`delivery_draft`) completes the delivery (`delivery_done`).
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
