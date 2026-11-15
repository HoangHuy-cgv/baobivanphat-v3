# Frontend delivery plan & staged dod

> **Lịch sử, không phải hiện trạng.** Trang này ghi lại Stage 0–7 đã dựng app như thế nào. Nó **không** mô tả app hôm nay: bản đồ màn hình đang chạy nằm ở [docs/features/README.md](../features/README.md), còn việc chưa làm nằm ở [docs/FEATURES.md](../FEATURES.md). Đọc trang này khi cần biết một quyết định đến từ giai đoạn nào; đừng đọc nó để biết màn nào đã có.
> **Lưu ý phân biệt tài liệu:** Đây là **kế hoạch bàn giao kỹ thuật theo Stage 0–7 & quy tắc code UI cho lập trình viên** (tên tệp được giữ để không làm gãy tham chiếu hiện có). **Feature Map đúng chuẩn `pstack` (User POV, không chứa chi tiết kỹ thuật/DB)** nằm tại [docs/features/README.md](../features/README.md). Mọi thay đổi giao diện đều phải bám đúng hợp đồng mẫu tại [ui-list-drawer-contract.md](ui-list-drawer-contract.md) và ảnh mẫu đã duyệt trong `scratch/order-frame/`.

---

## 1. Senior frontend rules for agent execution

1. **Prototype before React & strictly follow the signed-off sample:** Never invent new card blocks, uppercase subheaders, secondary metadata tables, or multi-step sub-views when rebuilding drawers. Follow the `540px` signed-off layout (`scratch/order-frame/` + catalog/v1 reference drawers).
2. **Strict Column & Field Whitelist:** Render only the tabs, columns, technical specs, and drawer blocks specified in `docs/designs/ui-list-drawer-contract.md` and confirmed domain rules.
3. **Six Mandatory UI States:** Every screen must explicitly handle:
   - **Happy path** (create/edit updates visible list without manual reload)
   - **Empty state** (meaningful Vietnamese message when zero rows match)
   - **Pending state** (primary submit buttons lock while a request is in flight)
   - **Refusal / Error state** (HTTP `400`/`403`/`409`/`423` errors render mapped Vietnamese copy from `docs/business/glossary.md` §25 strictly when an action fails. Never hang unsolicited Gate reminder banners in idle view.)
   - **Role & Gate state** (unauthorized actions hidden/refused cleanly; `ScreenRefusal` on forbidden URLs; Gate validation runs silently on submit and surfaces refusal copy only when clicked prematurely)
   - **Viewport fit** (zero horizontal overflow and zero page-level vertical scroll on `1920×1080` Desktop; zero horizontal overflow and `>= 48px` tap targets on `390×844` floor micro-pages `/floor/inventory`, `/floor/job/:id`, `/luong`)
4. **Module Hygiene:** Keep `views/` free of `drizzle-orm`, `schema.ts`, `service/`, raw `process.env`, unparsed `response.json()` `as` casts (use `readJson`), and derived-state `useEffect` (`AGENTS.md` §2).
5. **Minimal Inline Action, Button Choices:** Two to four options (such as payment accounts `Sacombank | ACB | Vietcombank | Tiền mặt`, product groups, or routes) are clickable chips/buttons, never nested sub-view hops with dropdowns and explanatory paragraphs.

---

## 2. Universal definition of done (all 3 gates required)

A frontend stage is **DONE** only when all three gates pass on the real working tree:

1. **Gate 1: Static & Unit Gate.** `pnpm check` exits `0` (`check-docs.mjs`, `cf workers types`, `tsc --noEmit`, `eslint`, `vitest run`).
2. **Gate 2: Behavioral E2E Gate.** `pnpm test:e2e` passes for the stage's spec, proving UI input -> persisted DB state -> reopened read-only drawer/list verification + `Lịch sử sửa` + explicit permission/validation refusals.
3. **Gate 3: Visual Evidence Gate.** Fresh PNG + ARIA JSON captures under `test-results/evidence/<feature>/` at `1920×1080` (and `390×844` for floor micro-pages) matching the approved drawer template with zero text overlap, zero unsolicited explainer clutter, and zero untranslated labels.

---

## 3. Staged execution map (vertical slices)

| Stage | ID | Scope & Files | Done Predicate |
| :--- | :--- | :--- | :--- |
| **0** | `UI-CONTRACT` | Lock `docs/designs/ui-list-drawer-contract.md`, settle `docs/designs/screen-interview.md`, sync `docs/business/*`, `docs/FEATURES.md`, `docs/BACKLOG.md`, and `docs/decisions.tsv`; keep `docs/.missing-paths` empty. | `pnpm check` exits `0`; `docs/.missing-paths` is empty; zero contradictions across specs. |
| **1** | `UI-SHELL-KIT` | Desktop-first shared UI kit (`PageShell`, `Toolbar`, `FittedTable`, `Drawer` `540px`, `Pagination`, frameless inputs, `fit-page.ts`) + `ShellLayout` (`200px` sidebar, dead-nav hiding) + `scripts/control-v3.mjs`. | `pnpm check` exits `0`; all E2E specs pass; clean `1920×1080` captures with zero horizontal overflow. |
| **2** | `UI-CATALOG` | Catalog UI + scoping (`customer_id` custom product owner, `pending_plate_fee`, `partner.brands_json`, `sales` scoped strictly to own `Đối tác` `customer`-role only without `Vật tư`/`Sản phẩm`/`Trục in` tabs, inline BOM on `ProductViewDrawer`, Vietnamese `Số làn`). | `pnpm check` exits `0`; all catalog E2E specs pass; PNG evidence captured across tabs. |
| **3** | `UI-SALES` | Ship `/quotations` (`Xin giá`) + minimal `money` `PT` receipt vouchers + rebuild `/sales` (`Đơn hàng`): `Xin giá` form/view drawer following template with complete technical specs (**kiểu túi, kích thước, chất liệu/cấu trúc màng, phụ kiện**); `Đơn hàng` 3 tabs, 8 date-first columns, `540px` view/create drawer faithful to `scratch/order-frame/` (**no Gate reminder banner**, inline **4 account chips + amount input + `Lập phiếu thu`** without narrative text, tooling row inside `.order-lines`, 5-row money block beside 3:4 image, 3-button `Tuyến`, `workshop_manager` edit lock). | `pnpm check` exits `0`; `quotations.spec.ts` & `sales.spec.ts` pass; visual PNGs match signed-off mẫu with full spec visibility and minimal inline receipt control; Feature Map synced under `docs/features/`. |
| **4** | `UI-INVENTORY` | Unified `Kho & Mua hàng` (`/inventory` 5 Desktop tabs + `/floor/inventory` `390×844`) + wire `PO`/`IN`/`PX` actions inside `Đơn hàng`. | `pnpm check` exits `0`; E2E spec passes at `1920×1080` and `390×844`. |
| **5** | `UI-MONEY` | `/money` 4-tab UI (`Phải thu \| Phiếu thu \| Phiếu chi \| Máy thổi`; `Máy thổi` shows numbers only, the 50/50 settlement CTA is deferred) + advance allocation & `Hoàn khách` workflows. `Phải trả` waits for purchasing. | `pnpm check` exits `0`; `money` E2E spec proves the four tabs, the `?status=draft` deep link, refund authority, and the role gate. |
| **6** | `UI-PRODUCTION` | Production module (`SX` Kanban/`Lệnh sản xuất` Desktop 2 tabs + `/floor/job/:id` `390×844` technician card flow) + auto-settlement. | `pnpm check` exits `0`; `production` E2E spec passes on Desktop and Phone. |
| **7** | `UI-ME-HOME` | Build `/luong` (`Công và lương`) + role-scoped landing strip on `/` + redirect floor roles to `/floor/*`. | `pnpm check` exits `0`; full `pnpm test:e2e` green across all roles and viewports. |

---

## 4. Feature verification index sync

Whenever a stage ships or a screen layout/behavior changes:
1. Update the corresponding **pure User-POV** recipe in `docs/features/` (no code/DB/stage details).
2. Keep `docs/features/README.md` & `.cursor/skills/verify-baobivanphat-v3/SKILL.md` aligned with shipped routes and spec handles.
3. Clean closed items in `docs/BACKLOG.md` (delete closed rows once verified; never mark done in place).
