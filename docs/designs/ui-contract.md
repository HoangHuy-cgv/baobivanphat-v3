# UI Contract

Single source of truth for design tokens, core layout laws, shared UI kit primitives, and viewport policies in Bao Bì Vạn Phát v3. Screen-specific feature flows and fields are owned by `docs/features/`.
Domain terms follow [glossary.md](../business/glossary.md), [roles.md](../business/roles.md), [money.md](../business/money.md), and [decisions.tsv](../decisions.tsv).

---

## 1. Operating model & viewport mandate

* **Primary Viewport:** `1920×1080` desktop (scales down to `1024px`). All five roles (`director`, `workshop_manager`, `accountant`, `sales`, `warehouse`) operate desktop screens (`/catalog`, `/quotations`, `/sales`, `/purchase`, `/inventory`, `/production`, `/money`, `/blowing`, and `/me`).
* **Mobile Policy (Desktop Five Roles Only):** Per `v3-desktop-five-roles-only-2026-11-22`, phone floor views (`/floor/inventory`, `/floor/job`) and the `technician` and `worker` roles are dropped; mobile viewport testing is deferred, and no screen is supported or tested below `1024px`. Per `v3-remove-mobile-shell-2026-11-23`, the shell renders one desktop sidebar and no mobile topbar or drawer.

---

## 2. Mandatory UI laws (MUST & MUST NOT)

Every agent and reviewer enforces these laws without exception. Any violation is an automatic review FAIL.

### Law 1: Short-name only (`name`)
* **MUST:** Every table cell, picker, header, drawer row, and chip MUST display `name` (short-name) only (e.g. `Màng PET in 888 Phấn Thơm`, `Hạt nhựa PE`, `Vòi 16`, `Hương Việt`).
* **MUST NOT:** Never render legal `full_name`, machine codes (`DH-`, `BG-`, `SP-`, `DT-`, `PO-`, `PN-`, `IN-`), or verbose specs that truncate with `...` inside UI layouts. Sole exception: cylinder engraving code on `Trục in` per `v3-codes-are-for-machines-2026-11-05`.
* **Legal `full_name` Scope:** `full_name` is strictly reserved for physical printing (A4/A5 paper slips) and file exports (PDF/Excel), or read-only `<details>` toggles.

### Law 2: Table header alignment parity
* **MUST:** Table column headers (`<th>`) MUST align directly with rendered column data (`<td>`):
  * **Text columns** (Partner, Product, Notes): header and data are both left-aligned (`text-align: left`).
  * **Numeric & currency columns** (Price, Total, Quantity): header and data are both right-aligned (`text-align: right`) using `.num` (`tabular-nums`).
  * **Badge, progress & fixed controls** (Status, Progress, Checkbox): header and data are both centered (`text-align: center`) inside a fixed-width column so the header sits visually centered directly over the data footprint.
* **MUST NOT:** Never center a header over left-aligned data or leave a header drifting away from the visual weight of its column.

### Law 3: Smart date formatting everywhere
* **MUST:** On screen, dates in the current calendar year MUST render as `dd/MM` (e.g. `18/11`); dates in any other year MUST render as `dd/MM/yyyy` (e.g. `18/11/2025`). This rule applies across EVERY list table, order row, and drawer via `SmartDate` / `formatSmartDate()`.
* **MUST:** Printed documents (quotations, orders, cash vouchers, and any paper produced by `window.print` or a print sheet) MUST always render the full year as `dd/MM/yyyy`, including dates in the current calendar year. `SmartDate` is the single render path: it shows the on-screen form and reveals the full-year form under `@media print`.
* **MUST NOT:** Never render redundant timestamps or seconds. Never render a full 4-digit year for the current calendar year on screen. Never omit the year on printed paper.

### Law 4: Shared borderless drawer printer icon
* **MUST:** Printable drawers MUST pass `onPrint` to `Drawer` (`Drawer.tsx`, `.drawer-header__print`, `32×32px`, `color: var(--text-muted)`, hover `color: var(--text)` alongside close button `×`).
* **MUST NOT:** Never render custom print buttons inside `status` or use custom bordered text `[ In ]`.

### Law 5: The 4 strict drawer bans
Every Drawer layout (`540px` slide-over) MUST obey these 4 bans:
1. **Zero external labels:** No `<label>` elements above or beside inputs and choice chips. Placeholders and button values are the only labels.
2. **Zero secondary lines:** Strictly one line per entity, line item, or data row. No subtitles, secondary descriptions, or multi-line wraps.
3. **Zero nested boxes:** Tables, chips, and summaries sit directly on the drawer canvas (`var(--section)`). Never wrap sections inside nested card borders or secondary backgrounds.
4. **Zero explanatory titles:** No section headers like "NHÓM HÀNG", "KIỂU ĐƠN", "DÒNG SẢN PHẨM", or "THANH TOÁN". Context and placement convey meaning.

### Law 6: 100% Peer layout parity & zero custom layout wrappers
* **MUST:** Before writing any new screen, toolbar, table, or drawer, the agent MUST inspect existing peer implementations (`/sales`, `/quotations`, `/catalog`, `/money`) and reuse their exact layout patterns:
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
* **MUST NOT:** Never invent custom screen headers (zero standalone `<h1>` screen titles above toolbars), never create custom table wrappers (e.g. `.purchase-table-wrap`), never add custom borders, border-radius, background fills, or card boxes around list tables, and never invent novel chrome that diverges from existing screens.

### Law 7: Single action path (Zero competing duplicate CTAs)
* **MUST:** A screen must offer exactly one clear action path per user intent.
* **MUST NOT:** Never duplicate action buttons in both the toolbar and table rows. When rows initiate an action (e.g. creating a PO from an order need row), the top toolbar MUST NOT carry a duplicate general button.

### Law 8: Drawer minimalism & single source of truth (ERP standard)
* **MUST:** Centralize entity lifecycle inside the primary View Drawer. 1-step direct operations (such as receiving goods against a PO) MUST be executed inline inside the View Drawer rather than spawning separate redundant drawers. Reversal actions (such as returning goods) MUST be initiated from the specific received shipment with full contextual awareness (pre-filled items, maximum returnable quantities, and automatic background ledger adjustments).
* **MUST NOT:** Never fragment an entity lifecycle into multiple disconnected, redundant popup drawers.

### Law 9: Reliable visual evidence (Zero black/blank captures)
* **MUST:** Every screenshot captured in E2E tests MUST explicitly await target component visibility (`expect(locator).toBeVisible()`) and DOM stability before calling `page.screenshot()`.
* **MUST NOT:** Never capture or accept black/blank screens (`#110f0d`), untranslated drawer backdrops, or unrendered components as visual evidence.

---

## 3. Design tokens baseline

Tokens live in [public.css](../../src/modules/platform/public.css) (VP Warm Dark) as the sole stylesheet allowed to declare custom properties.

* **Surfaces:** `--canvas` (`#110f0d`, flat dark surface with zero glow), `--card` (`#161412`), `--section` (`#1a1714`), `--border` (`rgba(255, 255, 255, 0.08)`), `--border-hairline` (`rgba(255, 255, 255, 0.06)`). Never use pure black (`#000`) or white surfaces in dark mode.
* **Typography:** `"Be Vietnam Pro"` (`--font`); `--text-xl` (`20px`), `--text-lg` (`18px`), `--text-base` (`14px`), `--text-compact` (`13px`). All numbers, currency `đ`, and dates use `.num` (`tabular-nums`).
* **Semantic & Actions:** `--primary` (`#2563eb`), `--brand` (`#ec1c24`), `--success` (`#34d399`), `--warning` (`#fbbf24`), `--danger` (`#f87171`).
* **Geometry:** `--radius-sm` (`4px`), `--radius-md` (`6px`), `--radius-lg` (`8px`), `--shadow-drawer` (`-4px 0 24px rgba(0, 0, 0, 0.6)`).
* **Dividers & Row Rhythm:** Borderless flat rhythm with whitespace (`gap: 10px`) between items. Detail property lists carry zero row-to-row lines; strictly one hairline (`var(--border-hairline)`) separates major sections.

---

## 4. Shared UI primitives

1. **Toolbar & Filters:** Tabs on left, search field (`36px`) + compact segmented filter strip (`.seg-btn`, `height: 28px`) in center, at most 1 primary CTA button on right (height `36px`, no `+` prefix).
2. **Choice Controls:**
   * **2–4 options:** Always use button choice chips. Text on the button is the value; zero external labels.
   * **> 5 options:** Use dropdown select or picker.
3. **Fitted Tables:**
   * Borderless flat canvas with quiet headers (`--text-faint`, `--text-sm`, zero bottom border).
   * Open directly with domain column (`Ngày` on transactions, `Tên` on masters; no STT column, no machine codes).
   * Multi-line transactions (e.g. POs with multiple products) provide separate dedicated columns for `Khách hàng` and `Sản phẩm` so product names align 100% on the left without indentation drift.
   * Inline progress bars are compact 3px accent bars placed directly beneath quantity figures, never row-spanning divider lines.
   * Dynamic fit pagination (`useFitPagination`) fits rows to screen height (`MIN_ROWS = 8`..`30`) with zero page vertical scroll. Active queues use `.table-wrap--scroll` with sticky headers.
4. **Status Badges (`StatusPill`):** Text color alone communicates state (`--success`, `--warning`, `--danger`, `--text-muted`). No border stroke, no background pill container, no bullet dot.
5. **Drawer Shell (`540px`):**
   * Pinned header: Entity short-name + borderless `StatusPill` + shared printer SVG icon + circular hover close `×` (`.drawer-header__actions`: both `32×32px`, pass `onPrint` to `Drawer`).
   * Body: Clean borderless blocks, semantic 4-column lines table (`Mẫu in / Sản phẩm | Số lượng | Đơn giá | Thành tiền`), artwork thumbnail spanning money summary, inline action strip.
   * Pinned footer (`.drawer-footer`, `padding: 12px 24px`, height `36px`):
     * Form drawers: `Hủy` (`.button--ghost`, left) │ Primary CTA (`.button--primary`, right).
     * View drawers: Destructive action (`Hủy đơn`, `Hủy phiếu` - `.button--danger`, left) │ Primary/secondary actions (right). View drawers omit footer completely when zero actions are available. Never render `Đóng` in the footer.
6. **Number & Input Formatting:**
   * All numbers, prices, and quantities MUST use Vietnamese thousand separators (`.` as thousand separator, e.g. `2.500.000`, `3.000`, `4.500`).
   * Inputs display with thousand separators and parse back cleanly. Units (`đ`, `kg`, `túi`, `m`) sit inside the input frame as inline suffixes.

---

## 5. Six screen states

Every screen handles all six explicitly:
1. **Happy path:** Create/edit updates the list in place without manual refresh.
2. **Empty:** Meaningful Vietnamese message when zero rows match.
3. **Pending:** Primary submit buttons lock while request is in flight.
4. **Refusal:** HTTP `400`/`403`/`409`/`423` render mapped Vietnamese copy from [glossary.md §25](../business/glossary.md).
5. **Role & Gate:** Unauthorized actions are hidden or refused cleanly; Gate validation runs silently until an invalid submission triggers refusal copy.
6. **Viewport:** Zero horizontal overflow and zero page-level vertical scroll at `1920×1080` (desktop, down to `1024px`).

---

## 6. Definition of done for a screen

1. `pnpm check` exits 0 with zero lint, type, comment, label, or doc errors.
2. Shipped flows proven by Playwright specs in `tests/e2e/`.
3. The PR's CI `e2e-screenshots-<shard>` artifact shows the screen at the shipping viewport with zero text truncation and zero English labels.
