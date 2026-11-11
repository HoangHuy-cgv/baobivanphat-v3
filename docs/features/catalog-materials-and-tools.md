# Materials, print tools, and employees

The remaining tabs on `/catalog` manage purchasable raw materials, customer rotogravure cylinder sets tracked by engraving code and location, and employee roles.

## Sub-features

- `material-master` creates and edits raw materials with `Nhóm`, `Quy cách`, and `Đơn vị`, logging one row in `Lịch sử sửa` per edited field.
- `print-tool-master` creates and updates rotogravure cylinder sets using physical engraving codes (e.g. `G4010806`), product name, owning customer, and current storage location across five factory/supplier locations.
- `employee-master` hires employees into one operational role (never Director), moves roles, and offboards employees so they can no longer sign in.

## How to get to it (user POV)

- Open `Danh mục` (`/catalog`) from the sidebar.
- Choose tab `Vật tư` (`catalog-tab-material`) and `Thêm vật tư` (`open-create-material`).
- Choose tab `Trục in` (`catalog-tab-print-tool`) and `Thêm trục in` (`open-create-print-tool`).
- Choose tab `Nhân viên` (`catalog-tab-employee`) and `Thêm nhân viên` (`open-create-employee`).

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Signed in as Director (`0901000003`), Accountant (`0901000002`), or Workshop Manager (`0901000005`).

- **Material lifecycle.** Create a material with group, spec, and unit, edit its fields, verify `Lịch sử sửa`, verify duplicate name refusal, and confirm Accountant refusal on material creation where restricted. Run `pnpm test:e2e tests/e2e/material-master.spec.ts`.
- **Print tool tracking.** Create a cylinder set, verify engraving code uppercase normalization, fix a code typo, move its storage location, and confirm carried-over sets without a customer stay editable. Run `pnpm test:e2e tests/e2e/print-tool-master.spec.ts`.
- **Employee lifecycle.** Hire a new employee, move their role, offboard them, verify `Lịch sử sửa`, and confirm sign-in refusal after offboarding. Run `pnpm test:e2e tests/e2e/employee-master.spec.ts`.
- **Proof.** Reopen any edited row or capture `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-print-tool`.

## Gotchas

- Cylinder engraving codes (`G4010806`) are the only codes rendered directly in list tables; other master lists hide system codes behind detail drawers and search.
- Print tools belong to customers and never accept warehouse stock movements or offset `Khuôn in` fees.
- Sales users do not see the `Vật tư`, `Trục in`, or `Nhân viên` tabs in `Danh mục`.
