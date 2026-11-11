# Frontend Feature Map & Definition of Done

Enforceable delivery roadmap for rebuilding and completing the Bao Bì Vạn Phát v3 frontend from a single UI contract ([ui-list-drawer-contract.md](ui-list-drawer-contract.md)). No stage starts before the previous stage's Done predicate passes.

---

## 1. Senior Frontend Rules for Agent Execution

1. **Prototype before React (`Doc -> HTML Shot -> React`):** Before modifying `src/modules/*/views/`, generate a static preview or capture `List`, `View Drawer`, and `Create/Edit Drawer` screenshots for operator visual sign-off when layout changes are non-trivial.
2. **Strict Column & Field Whitelist:** Render only the tabs, columns, and drawer blocks specified in `docs/designs/ui-list-drawer-contract.md`. Never invent extra KPI cards, secondary IDs, or multi-tab ERP forms.
3. **Six Mandatory UI States:** Every screen must explicitly handle:
   - **Happy path** (create/edit updates the visible list without manual browser reload)
   - **Empty state** (meaningful Vietnamese message when zero rows match)
   - **Pending state** (primary submit buttons lock while a request is in flight to block double submission)
   - **Refusal / Error state** (HTTP `400`/`403`/`409`/`423` errors render mapped Vietnamese labels from `docs/business/glossary.md` §25 inside `AlertStrip`, never raw stack traces or silent failures)
   - **Role & Gate state** (unauthorized actions hidden or refused cleanly; `ScreenRefusal` on forbidden URLs; terse Gate 1/Gate 2 blockers inside `AlertStrip`)
   - **Viewport fit** (zero horizontal overflow and zero page-level vertical scroll on `1920×1080` Desktop; zero horizontal overflow and `>= 48px` tap targets on `390×844` standalone floor micro-pages `/floor/inventory`, `/floor/job/:id`, `/me`)
4. **Module Hygiene:** Keep `views/` free of `drizzle-orm`, `schema.ts`, `service/`, raw `process.env`, unparsed `response.json()` `as` casts (use `readJson`), and derived-state `useEffect` (`AGENTS.md` §2).
5. **One line, button choice:** No `dòng phụ` under a title, row, or field. Two to four options are buttons, not a dropdown. No visible label when the control already shows the value (`docs/designs/ui-list-drawer-contract.md` §4, `v3-choice-buttons-no-subline-2026-11-10`).

---

## 2. Universal Definition of Done (All 3 Gates Required)

A frontend feature or stage is **DONE** only when all three gates hold on the real working tree:

1. **Gate 1 — Static & Unit Gate:** `pnpm check` exits `0` (`check-docs.mjs`, `cf workers types`, `tsc --noEmit`, `eslint`, `vitest run`).
2. **Gate 2 — Behavioral E2E Gate:** `pnpm test:e2e` passes for the screen's spec, proving UI input -> persisted DB state -> reopened read-only drawer/list verification + `Lịch sử sửa` + explicit permission/validation refusals.
3. **Gate 3 — Visual Evidence Gate:** Fresh PNG + ARIA JSON captures under `test-results/evidence/<feature>/` via `scripts/control-v3.mjs` (or Playwright spec shots) at `1920×1080` (and `390×844` for standalone floor micro-pages `/floor/inventory`, `/floor/job/:id`, `/me`) showing:
   - Screen list/empty state
   - `view` drawer (with borderless lines table, `.summary-split`, dynamic `Bước tiếp theo` block on `Đơn hàng`, and collapsed secondary `<details>` including `Chứng từ liên quan (n)`)
   - `create` / `edit` drawer (confirming conditional fields, frameless `16px` `.field-open` inputs, and 2-column numeric rows)
   - Zero untranslated English labels and zero raw system codes in list tables.

---

## 3. Staged Execution Map (Vertical Slices)

| Stage | ID | Scope & Files | Done Predicate |
| :--- | :--- | :--- | :--- |
| **0** | `UI-CONTRACT` | Lock `docs/designs/ui-list-drawer-contract.md`, `docs/designs/frontend-feature-map.md`, settle `docs/designs/screen-interview.md`, sync `docs/business/*`, `docs/FEATURES.md`, `docs/BACKLOG.md`, and `docs/decisions.tsv` (`docs/features/` shipped-flow recipes stay matched to current shipped code and update when Stage 2–7 UI slices land per `§4`), keep `docs/.missing-paths` empty. | `pnpm check` exits `0`; `docs/.missing-paths` is empty; zero contradictions across domain/design specs. |
| **1** | `UI-SHELL-KIT` | Author the Stage 1 UI Shell Kit spec alongside Desktop-first shared UI kit in `src/modules/platform/views/` (`PageShell`, `Toolbar`, `FittedTable`, `RecordDrawer` `540px`, `StatusPill`, `AlertStrip`, `CollapsibleGroup`, `PropertyGrid`, `MoneySummary`, frameless `16px` `.field-open`, `fit-page.ts` shrink recovery) + `ShellLayout` (`200px` sidebar, `< 1024px` vertical top-strip collapse, single `<main>`, `@media print` isolation, dead-nav hiding) + `scripts/control-v3.mjs` `--viewport phone` (`390×844`) & `horizontalOverflow` telemetry. | `pnpm check` exits `0`; all existing E2E specs + Stage 1 shell-kit E2E pass; `control-v3` captures clean `1920×1080` screenshots with zero horizontal overflow. |
| **2** | `UI-CATALOG` | Rebuild `src/modules/catalog/views/` per contract §5.5 (declare `status`, add nullable `customer_id`, `pending_plate_fee`, and `partner.brands_json`; enforce `sales` partial-PATCH preservation + `salesperson_id === me.id` API/tab scoping in `src/modules/access/model/roles.ts` & `catalog` services): drop `STT`, migrate inputs to frameless `16px` `.field-open`, progressive-disclosure `ProductFields`, 2-column numeric rows, inline BOM inside `ProductViewDrawer`, `Số làn` in Vietnamese, role-locked `Đối tác` drawer (`change_log` stripped for `sales`), and 1-click Director unlock on `Nhân viên`. | `pnpm check` exits `0`; all catalog E2E specs pass; PNG evidence captured for all 5 tabs + dynamic product create drawer. |
| **3** | `UI-SALES` | Ship `/quotations` (`Xin giá` — positioned above `Đơn hàng` in Sidebar), minimal `cash_voucher`/`cash_voucher_line` (`PT` receipt deposit) in `src/modules/money/` exposed via its `public.ts` barrel in Stage 3 so Gate 1 is testable live (Stage 5 expands `/money` UI + `PC`/`Máy thổi`), and rebuild `/sales` (`Đơn hàng`) per contract §5.0b & §5.1: `Xin giá` multi-line request (`Đã có trục / Chưa có trục` + `Số màu`), QLSX/Director price+MOQ entry, `make_sales_order` conversion to `Product` + `Đơn hàng` (`draft`), `/sales` 3 tabs (`Đang xử lý \| Hoàn thành \| Đã hủy` keeping `postpaid` in `Đang xử lý` until `order_receivable === 0`), 8 date-first columns using `Thương hiệu`, `540px` drawer enforcing same-group chip locking + same-print-type + `customer_id` product filter + `quantity_micros` decimal support for `kg`/`meter` + tooling table row (`Trục in` only on `new_print`, `Khuôn in` only on first converted `offset`) into 5-row `MoneySummary`, Gate 1 `PT` collection/approval while `draft` before `Chốt đơn`, 3-button `Tuyến` for `workshop_manager`/`director`, `reprint` design attach fallback, `workshop_manager` create/edit lock, and sync `docs/features/` + unit/E2E tests. | `pnpm check` exits `0`; `Xin giá` & `tests/e2e/sales.spec.ts` specs pass (including prepaid Gate 1 unlock & postpaid receivable retention); PNG evidence verifies `/quotations`, 8-column `/sales` table, and `540px` drawers; update `docs/features/sales-order-create.md` & add `Xin giá` recipe. |
| **4** | `UI-INVENTORY` | Build unified `Kho & Mua hàng` (`purchase` + `inventory` + `print_job` backend & views) per contract §5.2: Desktop **5-tab** workspace (`Chờ nhận & Giao` gated on finished `IN`/`SX` output, `Tồn kho & Sổ kho`, `Đơn mua hàng`, `Phiếu nhận & Giao hàng`, `Phiếu gửi in` for `accountant`/`director`) + standalone Telegram-linked Phone micro-page (`/floor/inventory`, `390×844`, `2` tabs, no sidebar, `warehouse` physical drafts `receipt_draft` / `Phiếu trả hàng` draft / R2 photo-gated `delivery_draft`, zero `IN`, zero prices) + wire `Tạo đơn mua hàng`, `Tạo phiếu gửi in`, `accountant`/`director` `PX` approval, and `sales` read-only `PX` sub-view inside `Đơn hàng`. | `pnpm check` exits `0`; E2E spec passes at `1920×1080` and `390×844` (PO & IN from `Đơn hàng`, warehouse `PN`/`PX`/`Phiếu trả hàng` drafts + photo, accountant post, finished-output `Chờ giao` guard, non-negative refusal, sales read-only `PX` check). |
| **5** | `UI-MONEY` | Build `money` module (`PT`/`PC` vouchers, `cash_voucher_line` allocations, `employee_id` on `PC salary`, `Tài chính` 4-tab screen including `Máy thổi` `50/50` `Vạn Phát` / `Tuệ Nhi` P&L & `Quỹ Máy thổi`, Director-only `customer_refund` approval) per contract §5.4 + wire `Lập phiếu thu` & advance allocation inside `Đơn hàng` `Bước tiếp theo` block. | `pnpm check` exits `0`; `money` E2E spec proves Gate 1 unlock straight from `Đơn hàng` drawer after `PT` posting, Gate 2 unlock at `0` receivable, and `403` refusal on non-Director refund approval. |
| **6** | `UI-PRODUCTION` | Build `production` module (`SX` sales & `stock` origins, immediate BOM material issue, Desktop **2-tab** `Bảng việc` Kanban/`Lệnh sản xuất`, standalone Telegram-linked Phone micro-page `/floor/job` & `/floor/job/:id` at `390×844` for `technician` assigned `Bước làm` only, output/scrap reporting driving `sales` auto-settlement) per contract §5.3 + wire `Tạo lệnh sản xuất` inside `Đơn hàng` `Bước tiếp theo` block. | `pnpm check` exits `0`; `production` E2E spec passes on `1920×1080` Kanban/`Lệnh sản xuất` and `390×844` `/floor/job/:id`, verifying auto-recomputed `amount_to_collect` on `Đơn hàng`. |
| **7** | `UI-ME-HOME` | Build `/me` (`Công và lương` for Desktop footer link + phone utility shell for `warehouse`/`technician`/`worker`, tap-to-expand `Ghi chú`) and wire role-based landing at `/` (`Đơn hàng` + conditional role-scoped pending-approval strip for office roles; direct floor routes for `warehouse`/`technician`/`worker`, updating `first-sign-in.spec.ts` cleanly) per contract §5.0 & §5.6. | `pnpm check` exits `0`; `me` + landing E2E specs pass across all 7 roles at `1920×1080` and `390×844`; full `pnpm test:e2e` suite green. |

---

## 4. Feature Verification Index Sync

Whenever a stage from **Stage 2** onward ships:
1. Update or add the corresponding user-POV recipe in `docs/features/`.
2. Register the shipped screen route, E2E spec, and `control-v3` command in `.dsh/skills/verify-baobivanphat-v3/features/README.md`.
3. Update `docs/BACKLOG.md` (delete closed rows; never mark rows "done" and leave them in place).
