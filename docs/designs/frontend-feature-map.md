# Frontend Feature Map & Definition of Done

Enforceable delivery roadmap for rebuilding and completing the Bao Bi Van Phat v3 frontend from a single UI contract (`docs/designs/ui-list-drawer-contract.md`). No stage starts before the previous stage's Done predicate passes.

---

## 1. Senior Frontend Rules for Agent Execution

1. **Prototype before React (`Doc -> HTML Shot -> React`):** Before modifying `src/modules/*/views/`, generate a static preview or capture `List`, `View Drawer`, and `Create/Edit Drawer` screenshots for operator visual sign-off when layout changes are non-trivial.
2. **Strict Column & Field Whitelist:** Render only the columns, tabs, and fields listed in `docs/designs/ui-list-drawer-contract.md`. Never invent extra KPI cards, secondary IDs, or ERP-style multi-tab forms.
3. **Six Mandatory UI States:** Every screen must explicitly handle:
   - **Happy path** (create/edit updates the visible list without manual browser reload)
   - **Empty state** (meaningful Vietnamese message when zero rows match)
   - **Pending state** (primary submit buttons lock while a request is in flight to block double submission)
   - **Refusal / Error state** (HTTP `400`/`403`/`409`/`423` errors render mapped Vietnamese labels from `docs/business/glossary.md` §25 inside `AlertStrip`, never raw stack traces or silent failures)
   - **Role & Gate state** (unauthorized actions hidden or refused cleanly; `ScreenRefusal` on forbidden URLs; Gate 1/Gate 2 blockers explained in plain Vietnamese)
   - **Viewport fit** (zero horizontal overflow and zero page-level vertical scroll on `1280x720`; clean card layout with `>= 44px` tap targets on `390x844` for phone-enabled screens)
4. **Module Hygiene:** Keep `views/` free of `drizzle-orm`, `schema.ts`, `service/`, raw `process.env`, unparsed `response.json()` `as` casts (use `readJson`), and derived-state `useEffect` (`AGENTS.md` §2).

---

## 2. Universal Definition of Done (All 3 Gates Required)

A frontend feature or stage is **DONE** only when all three gates hold on the real working tree:

1. **Gate 1 — Static & Unit Gate:** `pnpm check` exits `0` (`check-docs.mjs`, `cf workers types`, `tsc --noEmit`, `eslint`, `vitest run`).
2. **Gate 2 — Behavioral E2E Gate:** `pnpm test:e2e` passes for the screen's spec, proving UI input -> persisted DB state -> reopened read-only drawer/list verification + `Lịch sử sửa` + explicit permission/validation refusals.
3. **Gate 3 — Visual Evidence Gate:** Fresh PNG + ARIA JSON captures under `test-results/evidence/<feature>/` via `scripts/control-v3.mjs` (or Playwright spec shots) at `1280x720` (and `390x844` for phone-capable screens) showing:
   - Screen list/empty state
   - `view` drawer (with secondary details and `Lịch sử sửa` collapsed)
   - `create` / `edit` drawer (confirming conditional fields and 2-column short inputs)
   - Zero untranslated English labels and zero raw system codes in list tables.

---

## 3. Staged Execution Map (Vertical Slices)

| Stage | ID | Scope & Files | Done Predicate |
| :--- | :--- | :--- | :--- |
| **0** | `UI-CONTRACT` | Lock `docs/designs/ui-list-drawer-contract.md`, `docs/designs/frontend-feature-map.md`, settle `docs/designs/screen-interview.md`, remove orphaned `example-routes.md` test numbers, and clean prototype debris (`scratch/`, `.archify/`, `.opencode/`). | `pnpm check` exits `0`; `docs/.missing-paths` is empty; no stale doc references remain. |
| **1** | `UI-SHELL-KIT` | Rebuild shared UI kit in `src/modules/platform/views/` (7 primitives) + responsive `ShellLayout` (`1280x720` sidebar & `390x844` mobile header/nav) + dead-nav hiding of unshipped routes; extend `scripts/control-v3.mjs` with `--viewport phone`. | `pnpm check` exits `0`; `access` E2E specs pass; `control-v3` captures clean `ShellLayout` screenshots at `1280x720` and `390x844` with zero horizontal overflow. |
| **2** | `UI-CATALOG` | Rebuild `src/modules/catalog/views/` per contract §5.1: progressive-disclosure `ProductFields` by `product_group`, 2-column numeric rows, drop `Lanes` column from `ProductTable`, translate `Lanes` -> `Số làn` in `ProductViewDrawer`, clean code placement. | `pnpm check` exits `0`; all 7 catalog E2E specs (`partner-*`, `product-*`, `material-*`, `print-tool-*`, `employee-master`) pass; PNG evidence captured for all 5 tabs + dynamic product create drawer. |
| **3** | `UI-SALES` | Rebuild `src/modules/sales/views/` per contract §5.2: add `Đã thu` column, align `OrderDrawer` with 4-row tax table, 1-line progress bar, conditional Gate alert, collapsed `<details>` for design/children/history, in-place confirmed `edit` with `Lý do sửa`, and `Hủy` button on create. | `pnpm check` exits `0`; `tests/e2e/sales.spec.ts` passes; PNG evidence verifies collapsed history and 4-row tax table. |
| **4** | `UI-INVENTORY` | Build `inventory` module (`schema`, `model`, `service`, `routes`, `views`) for Phone `390x844` (`warehouse`) + Desktop (`director`, `accountant`), replacing placeholder `src/modules/access/views/InventoryPage.tsx`. Includes `Phiếu gửi in` (`IN`) tab and R2 proof photo upload. | `pnpm check` exits `0`; new `inventory` E2E spec passes at `390x844` and `1280x720` (balance rebuild, non-negative refusal, photo-gated `PX`); route mounted in navigation. |
| **5** | `UI-MONEY` | Build `money` module (`PT`/`PC` vouchers, `cash_voucher_line` allocations, `Công nợ` balances, Gate 1 & Gate 2 enforcement, `blowing_machine` unit dimension, Director-only `customer_refund` approval). | `pnpm check` exits `0`; `money` E2E spec proves Gate 1 unlock on `sales` after `PT` posting, Gate 2 unlock at `0` receivable, and `403` refusal on non-Director refund approval. |
| **6** | `UI-PURCHASE` | Build `purchase` module (`PO` order/stock origins, BOM + 2% pre-fill, computed receipt status, supplier returns `is_return` paired with `inventory` receipts). | `pnpm check` exits `0`; `purchase` E2E spec proves order PO -> Warehouse receipt draft -> Accountant post -> computed PO status & updated `sales` line received ledger. |
| **7** | `UI-PRODUCTION` | Build `production` module (`SX` work orders, immediate BOM material issue, Desktop Kanban + List toggle, Phone `390x844` technician card view, Telegram claim link, output/scrap reporting driving `sales` auto-settlement). | `pnpm check` exits `0`; `production` E2E spec passes on both `1280x720` Kanban and `390x844` technician view, verifying auto-recomputed `amount_to_collect` on `sales`. |
| **8** | `UI-ME-HOME` | Build `me` module (personal work & `salary` voucher view at `390x844` & desktop) and upgrade `HomePage` attention queue (*"Cần xử lý / Đang bị chặn"*). | `pnpm check` exits `0`; `me` + `home` E2E specs pass across roles; full regression suite `pnpm test:e2e` green. |

---

## 4. Feature Verification Index Sync

Whenever a stage from **Stage 2** onward ships:
1. Update or add the corresponding user-POV recipe in `docs/features/`.
2. Register the shipped screen route, E2E spec, and `control-v3` command in `.dsh/skills/verify-baobivanphat-v3/features/README.md`.
3. Update `docs/BACKLOG.md` (delete closed rows; never mark rows "done" and leave them in place).
