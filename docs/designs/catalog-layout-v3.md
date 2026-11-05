# Design Specification: Catalog Screen V3 & UI Baseline Layout

## 1. Context & Business Intent

The master catalog screen (`/catalog`) maintains the foundation master records for Bao Bì Vạn Phát: Partners (Customers & Suppliers), Materials, Products & BOMs, Print Tools (Cylinders), and Employee Access/Unlock.

### Core Architecture Standard (Lauren Tan / Dune Standard)
1. **Docs First**: Business documentation (`docs/business/catalog.md`, `glossary.md`, `glossary-allowlist.tsv`, `decisions.tsv`) and Architectural Policy (`src/modules/AGENTS.md §5`) precede code.
2. **Backend Owns Truth**: Domain invariants, data validation, refusal codes (HTTP 400/403/409), sequences, and change logging are strictly owned by `model/` and `service/`.
3. **Frontend as Skin**: Views (`CatalogPage.tsx`, Drawer components) strictly render server state and submit standard actions; views contain zero domain business logic.
4. **Mechanical Verification**: Every change must be verified with automated checks. `node scripts/check.mjs` must maintain 13/13 PASS at all times.

---

## 2. UI Baseline Policy (Inherited from v2)

All tabs of `/catalog` and future operational screens conform to the **Partner UI Baseline**:

### 2.1 Naming & Identifier Discipline
- **short-name (Tên ngắn/thường gọi)**: The operational identifier displayed everywhere internally (data table rows, card headings, drawer titles).
- **full-name (Tên pháp lý đầy đủ)**: Used exclusively for official document generation, legal contracts, and e-invoices. Stored in DB alongside short-name; editable in master forms; omitted from compact table rows.
  - Fallback contract: `partnerLegalName(partner) = partner.fullName?.trim() || partner.name`.
- **System Codes (`DT`, `NVL`, `SP`)**: Hidden from primary UI list tables. Used for backend foreign keys, API parameters, and test attributes (`data-*-code`). Inspected only inside Drawer details.
- **Business Exception - Cylinder Code (`CTI`)**: Visible as a table column on the Print Tool list table because cylinder codes (`CTI-xxxxx`) represent universal physical wording between printing workshops and engravers.

### 2.2 Fitted Table Layout (Zero Page Scroll)
- **Viewport Fitting**: Screens utilize `useFitPagination` to dynamically calculate row counts matching viewport height. No vertical window scrollbars (`overflow-y: hidden`). Fallback to `overflow-y: auto` under 600px viewport height.
- **First Column**: Always `STT` (numerical sequential index, 1-based, centered, muted color `--text-muted`).
- **Borderless Flat Presentation**: Borderless table container (`border: none`), subtle horizontal hairline borders (`border-bottom: 1px solid var(--border-hairline)`).
- **No Border Enclosures**: Status badges and code tags (`<code>`) use flat styling without heavy boxed borders (`border: none`).
- **Strict Row Uniformity**: Table cells enforce single-line height (`white-space: nowrap`) to avoid row height jitter during pagination calculation.

### 2.3 Drawer Master-Detail Standard
- **Toolbar Action**: Primary "+ Thêm [Thực thể]" button resides on the tab's top right toolbar.
- **Row Selection**: Clicking any row opens a side Drawer from the right.
- **Header**: Displays short-name (or CTI code), with a red `×` close icon (`aria-label="Đóng"`). Closes via `×`, backdrop click, or `Escape`.
- **Body**: Scrollable independent body partitioned into sections with `PropertyList` (Label : Value).
- **Footer**: Sticky footer housing actions ("Sửa", "Lưu", "Hủy").
- **1-Click Row Actions**: Critical quick operational actions (e.g. Unlocking locked accounts) reside directly on the table row as a single-click button.

---

## 3. Detailed Tab Specifications

### Tab 1: Đối tác (Partners)
- **Columns**: `STT` (56px) | `Đối tác` (short-name) | `Phân loại` | `Điều khoản` | `Phụ trách`.
- **Backend Schema Change**:
  - Add nullable `full_name` column to `partner` table: text, trimmed, max 200 characters.
  - `name` continues to store the daily short-name.
  - Ownership: `fieldOwner("full_name")` evaluates to `"shared"` (editable by actors with either customer or supplier permission).
  - Search: Table client-side filter searches `name`, `fullName`, `code`, and `taxCode`.
- **Drawer**:
  - `PartnerViewDrawer`: Shows short-name, full-name, tax code, roles, payment modes, assigned salesperson, status. Footer has "Sửa" button.
  - `PartnerForm`: Fields for `name` (required, short-name), `fullName` (optional, legal name), `taxCode`, role checkboxes (Customer, Supplier), and role-specific payment terms.
- **Refusal**:
  - Saving a `full_name` exceeding 200 characters rejects with 400 `invalid_full_name`.

### Tab 2: Vật tư (Materials)
- **Columns**: `STT` (56px) | `Tên vật tư`.
- **UI Adjustment**:
  - Remove visible `Mã` column from the table.
  - Retain `data-material-code={material.code}` on `<tr>` for testing and mechanical checks.
- **Drawer**:
  - `MaterialViewDrawer`: Displays Material Code (`NVL-xxxxx`) and Name. Footer has "Sửa" button. (Note: `status` column does not exist on `material` table per Decision 198).
  - `MaterialForm`: Name input.

### Tab 3: Sản phẩm & Định mức BOM (Products & BOM)
- **Columns**: `STT` (56px) | `Sản phẩm` | `Nhóm sản phẩm` | `Lanes` | `Bước phụ kiện`.
- **DOM Attributes**: Retain `data-product-code={product.code}`, `data-lanes={product.lanes ?? ""}`, `data-accessory-steps={product.accessorySteps.join(",")}` on `<tr>`.
- **UI Adjustment**:
  - Transition from vertical card list to fitted DataTable.
  - Remove visible `SP` code column from table.
  - Add "+ Thêm sản phẩm" button to toolbar.
- **Drawer Master-Detail (`ProductDrawer`)**:
  - Mode 1: `ProductViewDrawer`:
    - Section 1: Specifications (dimensions cut pitch, web width, length, width, thickness, pouch style, closure, handle, features, selling price). "Sửa" button switches to `ProductForm`.
    - Section 2: BOM Versions List (displays all versions newest first; lists material name, quantity, derived unit `m/m` or `túi`).
    - Footer button: "+ Định mức mới" opens `BomEditor` sub-view.
  - Mode 2: `ProductForm`:
    - Form to create or edit product technical specifications.
    - If `mode === "create"`: BOM sections are hidden (product ID does not exist yet).
    - If actor is `workshop_manager`: Selling price field is disabled/read-only per `roles.md §2`.
  - Mode 3: `BomEditor`:
    - Starts from latest lines; selects material from catalog; posts new immutable version (`intent: "save_bom"`).
    - Action lifecycle: Successful BOM submission refreshes version list and stays inside `ProductViewDrawer` (does not prematurely close the drawer).

### Tab 4: Trục in (Print Tools)
- **Columns**: `STT` (56px) | `Mã trục` (`CTI-xxxxx`) | `Khách hàng` | `Số trục` | `Đơn giá` | `Vị trí` | `Tiền trục`.
- **UI Adjustment**:
  - Retain `Mã trục` column (business exception).
  - Clean styling: `.code` and status badges render borderless (`border: none`).
- **Drawer**:
  - `PrintToolViewDrawer`: Displays cylinder code, customer, quantity, unit price, current location, payment status. Footer has "Chuyển vị trí / Sửa" button.
  - `PrintToolForm`: Edit location (cylinder move) or create cylinder.

### Tab 5: Nhân viên (Employees) & 1-Click Unlock
- **Columns**: `STT` (56px) | `Nhân viên` (short-name) | `Số điện thoại` | `Vai trò` | `Trạng thái` | `Hành động`.
- **Module Architecture & Boundary Enforcement (Dune Standard S1–S4)**:
  - `access` module owns employees and lockout calculations.
  - Add `listEmployeesWithLockout(env)` in `src/modules/access/service/employee.ts`:
    - Selects employees (`id`, `name`, `shortName`, `phone`, `role`, `status`).
    - Evaluates dynamic lockout per employee phone using `isPhoneLocked(env, phone)` from `sign_in_attempt`.
    - Returns `isLocked: boolean`.
  - Expose `GET /api/access/employees` in `api/index.ts` gated strictly by `can(role, "unlock_locked_account")`.
  - Export contract via `src/modules/access/public.ts`.
  - In `CatalogPage.tsx`, `catalogLoader()` fetches `/api/access/employees` only when `canUnlock` is true.
- **1-Click Unlock Interaction**:
  - If `isLocked === true`: Row renders high-contrast badge `Bị khóa` and a direct **[ Mở khóa ]** button.
  - Director clicks **[ Mở khóa ]** $\rightarrow$ Form submits `intent: "unlock"` with `phone` $\rightarrow$ Account is unlocked with 0 manual typing.

---

## 4. Implementation Steps (Docs First & Dunes Discipline)

### Step 0: Documentation Prerequisites (Docs First)
1. `docs/decisions.tsv`:
   - Add decision row for `v3-partner-full-name-2026-11-05` and `v3-catalog-ui-baseline-2026-11-05`.
   - Validate with `qsv validate` to ensure 3-column TSV schema compliance.
2. `docs/business/glossary.md`:
   - Register `full_name` in Section 20 Partner labels (`Tên pháp lý đầy đủ`).
3. `docs/business/glossary-allowlist.tsv`:
   - Allowlist `full_name` and error code `invalid_full_name`.
4. `docs/business/catalog.md`:
   - Update §1 Partner master table: add `full_name` (optional, max 200 chars).
   - Update §1 Must reject table: add `Save a full_name longer than 200 characters` -> `refused with 400 invalid_full_name`.
   - Update §3 Product screen & §4 Product BOM screen to match fitted table and Drawer Master-Detail.
5. `src/modules/AGENTS.md`:
   - Add §5 UI Baseline Policy.
6. Verify check scripts: `node scripts/check-glossary.mjs`, `vale`, `lychee`.

### Step 1: Backend Implementation (Partner full_name & Access Lockout API)
1. Drizzle Migration `drizzle/0012_partner_full_name.sql`:
   ```sql
   ALTER TABLE `partner` ADD COLUMN `full_name` text;
   ```
2. `src/modules/catalog/schema.ts`:
   - Add `fullName: text("full_name")` to `partner` table.
3. `src/modules/catalog/model/partner.ts`:
   - Add `fullName: string | null` to `PartnerInput`, `PartnerSnapshot`, `PartnerRow`.
   - Update `PartnerErrorCode` union with `"invalid_full_name"`.
   - Validate in `parsePartnerInput()`: length <= 200.
   - Update `fieldOwner("full_name")` -> `"shared"`.
   - Update `partnerChanges()` -> track `"full_name"`.
   - Add pure helper `partnerLegalName(partner: { name: string; fullName: string | null }): string`.
4. `src/modules/catalog/service/partners.ts`:
   - Update `listPartners` to select `fullName`.
   - Update insert and update queries for `fullName`.
5. `src/modules/access/`:
   - Add `listEmployeesWithLockout(env)` in `src/modules/access/service/employee.ts`.
   - Expose `GET /api/access/employees` in `api/index.ts` gated by `unlock_locked_account`.
   - Export through `src/modules/access/public.ts`.
6. Run unit tests: `pnpm exec vitest run`.

### Step 2: Frontend Refactor & Modularization (Views as Skin)
1. Modularize Drawer components under `src/modules/catalog/views/`:
   - `PartnerDrawers.tsx` (`PartnerViewDrawer`, `PartnerForm`)
   - `MaterialDrawers.tsx` (`MaterialViewDrawer`, `MaterialForm`)
   - `ProductDrawers.tsx` (`ProductViewDrawer`, `ProductForm`, `BomEditor`)
   - `PrintToolDrawers.tsx` (`PrintToolViewDrawer`, `PrintToolForm`)
2. Update `CatalogPage.tsx`:
   - Apply `useFitPagination` across all tabs.
   - Remove visible code columns from Material and Product tables.
   - Keep `Mã trục` on Print Tool table; render `.code` and badges with `border: none`.
   - Implement Tab 5 fitted employee table with 1-click unlock button.
   - Prevent premature drawer closure on `save_bom` action.

### Step 3: Verification & Automated Tests
1. Unit tests:
   - Verify `model/partner.test.ts` covers `fullName` valid and refusal (>200 chars).
   - Verify `service/partners.test.ts` records change log on `full_name`.
2. Mechanical checks:
   - Run `node scripts/check.mjs` $\rightarrow$ Must achieve 13/13 PASS.
