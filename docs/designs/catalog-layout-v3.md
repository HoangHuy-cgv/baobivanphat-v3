# Catalog screen, tab layout

The screen rules live in [catalog.md §3](../business/catalog.md#3-product-screen) and the UI baseline lives in [src/modules/AGENTS.md §5](../../src/modules/AGENTS.md#5-ui-baseline-policy-partner-baseline). This file keeps only the per-tab layout those two do not carry.

## Catalog deltas from the baseline

- Legal name fallback: `partnerLegalName(partner) = partner.fullName?.trim() || partner.name`.
- Fitted pagination falls back to `overflow-y: auto` below 600px viewport height.
- Table cells stay single-line (`white-space: nowrap`) so the pagination count does not jitter.

## Tab specifications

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
- **Columns**: `STT` (56px) | `Mã trục` (`G4010806`) | `Khách hàng` | `Số trục` | `Đơn giá` | `Vị trí` | `Tiền trục`.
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

## Status

Shipped 2026-11-05. Open work lives in [BACKLOG.md](../BACKLOG.md).
