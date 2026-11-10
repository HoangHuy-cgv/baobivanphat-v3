# Materials, print tools, and employees

The remaining tabs on `/catalog` manage purchasable raw materials (`NVL-NNNNN`), customer rotogravure cylinder sets (`print_tool` tracked by physical engraving code and last-known location), and employees (`NV-NNNNN` with single-role assignment and offboarding).

## Sub-features

- `material-master` creates and edits materials with optional `Nhóm` (`material_group`), `Quy cách` (`material_spec`), and `Đơn vị` (`material_unit`), logging one change row per edited field.
- `print-tool-master` records rotogravure cylinder sets by physical engraving code (e.g. `G4010806`), customer, product name, and one of five locations (`Kho Vạn Phát`, `Trang Tín`, `Kiến Tâm`, `Tuệ Nhi`, `Khách đang giữ`).
- `employee-master` hires employees with one of five operational roles (never `director`), moves roles, offboards inactive employees, and blocks sign-in after offboarding.

## How to get to it (user POV)

- Open `/catalog` (`Danh mục`).
- Choose tab `Vật tư` (`catalog-tab-material`) and `+ Thêm vật tư` (`open-create-material`) for materials.
- Choose tab `Trục in` (`catalog-tab-print-tool`) and `+ Thêm trục in` (`open-create-print-tool`) for cylinders.
- Choose tab `Nhân viên` (`catalog-tab-employee`) and `+ Thêm nhân viên` (`open-create-employee`) for employees.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Signed in as Director (`0901000003`), Workshop Manager, or Accountant (`0901000002`).

- **Material create, edit, and duplicate refusal.** Create a material with group, spec, and unit, edit its fields, verify change-log rows, and verify case/spacing duplicate refusal. Run `pnpm test:e2e tests/e2e/material-master.spec.ts`.
- **Print tool create, code edit, location move, and carried blank-customer row.** Create a cylinder set, normalize its engraving code to uppercase, correct that code (letters, digits, hyphens, and underscores), move its location, and verify carried sets with no customer remain editable. Run `pnpm test:e2e tests/e2e/print-tool-master.spec.ts`.
- **Employee hire, role move, and offboard.** Hire an employee, move their role, offboard them, verify change-log entries, and confirm offboarded employees cannot sign in. Run `pnpm test:e2e tests/e2e/employee-master.spec.ts`.
- **Proof.** Capture any tab with `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-print-tool`.

## Gotchas

- Cylinder engraving codes (`G4010806`) are the only codes shown directly on a list table; `DT`, `SP`, `NVL`, and `NV` codes stay off list tables and out of primary drawer property grids (relegated to subtle header/collapsed metadata per [docs/designs/ui-list-drawer-contract.md](../designs/ui-list-drawer-contract.md)).
- Print tools are customer property, never inventory items: receipts, deliveries, and stock ledger movements against a print tool are always refused.
- An offset `plate` (`Khuôn in`) is a fee on the sales order and is refused on the print tool master.
