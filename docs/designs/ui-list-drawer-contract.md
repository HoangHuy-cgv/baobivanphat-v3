# List and drawer contract

Status 2026-11-06. Owner: `v3-list-drawer-contract-2026-11-06`, `v3-sales-tax-table-2026-11-06`,
`v3-sales-edit-tier1-2026-11-06`, `v3-sales-drawer-image-deferred-2026-11-06`.
Applies to every screen that lists records and opens a drawer. The catalog drawer is the reference
implementation. When this file and a screen disagree, this file wins; a new layout needs a decision
row first.

**Prototype open.** The prototype at `baobivanphat-v3-proto-drawer` (scratch, throwaway) follows v1
blocks at 560px: entity header, meta bar, three money cards, product cards, lock block, tax table,
closed history. Sections 3 and 4 below still describe the earlier flat property list and product
table; do not build from them until the operator approves the prototype and this file is amended.

## 1. List

- One fitted table, one row per record, click opens the view drawer from the right. Fitted pagination
  (`useFitPagination`) adapts the page height to the viewport with no vertical page scroll
  (`overflow-y: hidden`).
- Column order: `STT` (56px, 1-based, centered, `--text-muted`) → identity (short-name) → status when
  the record has one → money columns.
- A money screen carries the triple together and never two of three:
  `Tổng cần thanh toán`, `Đã thu`, `Còn phải thu`. Right-aligned, unit `đ`, one width token.
- Codes stay off the list. The cylinder engraving code is the only exception (§6).
- Status renders as `status-badge`, borderless; a status badge and a code tag carry no boxed border.
  A record with no status shows no badge.
- The only action on a row is a single-click button for the quick operational action (unlocking a
  locked account is the example). Create is the primary `+ Thêm <thực thể>` button on the top tab
  toolbar and nowhere else.
- The table container is borderless, with a hairline under each row (`border-bottom: 1px solid
  var(--border-hairline)`) and no bottom border on the last row.
- One formatter renders money and dates for the list and the drawer; no screen formats its own.

## 2. Drawer shell

`Drawer` (`platform/views/Drawer.tsx`) stays the primitive. A record screen mounts `RecordDrawer`
(platform kit) and nothing mounts `Drawer` directly:

```
<RecordDrawer
  mode="view" | "create" | "edit"
  title={shortName}
  onClose={...}
  view={...}      // mode view
  form={...}      // mode create | edit
  actions={...}   // footer buttons
/>
```

**Header.** One title line: short-name (cylinder code exception). Borderless red `×`,
`aria-label="Đóng"`, no redundant text "Đóng" button. It closes on `×`, a backdrop click, or `Escape`.
No subtitle in this version: code, status and assignee are property rows in the body. The body never
repeats the header title.

**Body.** The body shows the detailed properties, technical specs, related sub-records (BOM versions),
and system identifiers. Two containers, one per mode:

- view: `drawer-view__body` — property list first, then optional money strip, optional data tables,
  optional history. No `.drawer-section__title`: a table labels itself with its header row, a money
  strip labels each number.
- create / edit: `drawer-form__body` — fields top to bottom, label above the control.

A view carries at most one inline action block with inputs: the quantity lock (flow §2.1). Every
other action is a footer button.

**Footer.** Right-aligned; a destructive action sits on the left of a two-sided footer; at most one
`button--primary`; a cancel is `button--ghost`.

| mode | footer |
| :--- | :--- |
| view | state actions + `Sửa` (primary) when the actor holds the action |
| create | `Hủy` (ghost) + `Tạo <entity>` (primary) |
| edit | `Hủy` (ghost) + `Lưu` (primary) |

A mode a rule refuses is absent, not disabled. A form never lives in the body when a footer button
can own it.

## 3. Modes

| mode | title | body | exit |
| :--- | :--- | :--- | :--- |
| view | short-name | property list + tables | `×`, `Escape`, backdrop |
| create | `Thêm <entity>` | empty form | save closes to the list; cancel closes |
| edit | unchanged | prefilled form | save returns to view; cancel returns to view |

Mode switch happens in place: header stays, body and footer swap. A record screen serves all three
modes. Sales is the last screen to gain edit.

## 4. Sales order

**Header.** Customer short-name.

**View body, in order:**

1. Property list: `Mã đơn` (inside `<code>`), `Nhãn hàng`, `Trạng thái` (badge), `Phụ trách`,
   `Ngày tạo`, `Điều khoản`, `Tệp thiết kế` (file name only; the preview image waits for the R2
   pipeline, decision `v3-sales-drawer-image-deferred-2026-11-06`).
2. Money strip: `Tổng cần thanh toán`, `Đã thu`, `Còn phải thu`, each with `đ`; `Chưa có giá`
   appears once, on the amount, not three times.
3. Product table: `Sản phẩm` (name, with group · route · print type · ngày giao on a second line),
   `SL`, `Đơn giá`, `Nhận`, `SX`, `Giao`, `Còn`. No system code on the row.
4. Quantity lock, only when flow §2.1 allows it: one sentence, one input per unlocked line, one
   submit, preview `Tổng quyết toán` and `Còn phải thu sau khóa`. A locked line shows its quantity.
5. Tax table, four rows, breaking down the same number as `Tổng cần thanh toán`:
   `Tiền hàng (chưa VAT)`, `Phí trục`, `Thuế VAT <vatRate>%`, `Tổng cộng`.
   Before the lock the basis is the ordered quantity; after the lock it is `settlement_qty`
   (money.md §1.4), so the table and the money strip never show two different totals.
   The rate comes from `order.vatRate`, never a literal.
6. History: closed `<details>` with `Lịch sử sửa (n)`; the change log carries Vietnamese field
   labels, not `unit_price` / `delivery_date`.

Not in this wave: related documents, order note, print button, images. Their modules do not exist.

**Create.** Title `Thêm đơn hàng`; customer, brand, order type, lines; footer `Hủy` + `Tạo đơn`.
The form resets when it closes.

**Edit.**

- Draft: the actor holding `create_or_edit_draft` edits customer, brand and lines until the API
  refuses (flow §1). Sales loses the action after the first send.
- Sale: only the Director and the workshop manager (`update_items_on_confirmed_order`) edit quantity,
  unit price, delivery date, and add or remove a line. A reason is required; each save writes one
  change-log row. Product, route, brand, payment mode and VAT are refused as tier 2 (flow §1.1).
- Removing a line that was received, produced or delivered must be refused. The guard in
  `sales/service/update.ts` currently reads an empty child ledger and lets it through; fix it in the
  same wave and test the refusal.
- Footer `Hủy` + `Lưu`; save returns to view.

## 5. Tokens

Layout values live in `access/views/theme.css` beside the color and type tokens. `kit.css` and every
`views/*.css` consume them; a raw px for one of these is a defect.

| token | value |
| :--- | ---: |
| `--drawer-width` | 520px |
| `--drawer-header-pad` | 18px 24px |
| `--drawer-body-pad` | 24px |
| `--drawer-footer-pad` | 16px 24px |
| `--drawer-block-gap` | 20px |
| `--drawer-section-gap` | 12px |
| `--drawer-label-width` | 140px |
| `--drawer-close-size` | 40px |
| `--table-stt-width` | 56px |
| `--table-money-width` | 120px |

## 6. Names and identifiers

- **short-name (Tên ngắn/thường gọi)**: The primary identifier shown across all operational UI layouts, tables, cards, and drawer headers. Short, recognizable, daily business wording.
- **full-name (Tên pháp lý đầy đủ)**: Used exclusively for document exports, formal contracts, e-invoices, and legal paperwork. Stored in DB alongside short-name; editable in master forms; never crowded onto compact table rows.
- **System Codes (`DT`, `NVL`, `SP`)**: Hidden from primary UI list tables. Codes belong to backend linkage, URLs, and automated test attributes (`data-*-code`). They are inspected only inside detail Drawers.
- **Business Exception - Cylinder Code**: Displayed directly on the Print Tool list table because cylinder engraving codes (e.g. `G4010806`) are universal physical wording between printing workshops and cylinder engravers.

## 7. Typography (one font)

- **One family**: Every screen renders `"Be Vietnam Pro"` through `--font`. A second family, including a browser monospace on `code`, is a defect.
- **One code size**: Text inside `code` renders at `--text-base`, the size of the row or field that holds it. The engraving code reads at the same size as the product name beside it.
- **No chip**: A code carries no background, no border, no padding, and no radius. It reads as plain text in its row, so a code and a name look like the same kind of fact.
- **Controls inherit**: `button`, `input`, `select`, and `textarea` inherit the family and the size, so no control falls back to a system face.
- **Home**: the face is self-hosted in `public/fonts/be-vietnam-pro.css`; the single `code` rule in `theme.css` carries the family and the size, and no other stylesheet restates them.

## 8. Enforcement

Not enforced yet: `scripts/check-drawer-contract.mjs` does not exist, and §9 step 1 writes it.

`check-ui-kit.mjs` keeps S10 and the kit anchors.

## 9. Work order

1. Tokens + `RecordDrawer` + `scripts/check-drawer-contract.mjs`, with no visual change. The check must
   fail on: a `<Drawer` mount outside `platform/views`; a `drawer-section__title` in a view body; a footer
   with more than one `button--primary` or a cancel that is not `button--ghost`; a create footer without a
   cancel; a table carrying one or two of the three money columns; a raw px for a token value in
   `views/*.css`; a status rendered without `status-badge`.
2. Cleanup: audit [`2026-11-06-drawer-audit.md`](../audits/2026-11-06-drawer-audit.md) §4.
3. Sales: list column `Đã thu`, then view, create, edit, lock, tax table.
4. Catalog and employee: drop the duplicate identity row, the dead `onClose` props, the nested
   `drawer-view`, and the second cancel style.
5. `pnpm check` and the browser suite green; screenshots at 1366×768 and 390×844.
