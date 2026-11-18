# Materials, print tools, and employees

The remaining tabs on `/catalog` manage purchasable raw materials, customer rotogravure cylinder sets, and employee roles. Each cylinder set is tracked by its engraving code and its storage location.

## Sub-features

- `material-master` creates and edits raw materials with a short `name`, optional `Tên đầy đủ`, `Nhóm`, group-scoped structured attributes, legacy `Quy cách`, and `Đơn vị`. Each edited field writes one row in `Lịch sử sửa`. Unambiguous legacy `material_spec` text may be auto-parsed into structured fields on migrate without deleting the original text.
- `print-tool-master` creates and updates rotogravure cylinder sets from the physical engraving code (e.g. `G4010806`), the product name, the owning customer, and the current storage location. The location is one of four factory or supplier locations (`Vạn Phát`, `Kiến Tâm`, `Tuệ Nhi`, `Trang Tín`).
- `employee-master` hires an employee into one operational role (never Director) and moves that role. Offboarding an employee stops their sign-in.

## How to get to it (user POV)

- Open `Danh mục` (`/catalog`) from the sidebar.
- Choose tab `Vật tư` (`catalog-tab-material`) and `Thêm vật tư` (`open-create-material`).
- Choose tab `Trục in` (`catalog-tab-print-tool`) and `Thêm trục in` (`open-create-print-tool`).
- Choose tab `Nhân viên` (`catalog-tab-employee`) and `Thêm nhân viên` (`open-create-employee`).

## Driving it with Playwright & control-v3

- **Material lifecycle.** Create a material with group, spec, and unit, then edit its fields. Verify `Lịch sử sửa` and the duplicate name refusal. Confirm the `sales` refusal on material creation (`403 no_permission`); the accountant and the director may create one. Run `pnpm test:e2e tests/e2e/material-master.spec.ts`.
- **Print tool tracking.** Create a cylinder set. Verify the engraving code is uppercased, fix a code typo, and move the storage location. Confirm a carried-over set without a customer stays editable. Run `pnpm test:e2e tests/e2e/print-tool-master.spec.ts`.
- **Employee lifecycle.** Hire a new employee and move their role. Offboard them, then verify `Lịch sử sửa` and confirm sign-in is refused. Run `pnpm test:e2e tests/e2e/employee-master.spec.ts`.
- **Proof.** Reopen any edited row or capture `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-print-tool`.

## Gotchas

- Cylinder engraving codes (`G4010806`) are the only codes shown directly in list tables. Other master lists hide system codes behind detail drawers and search.
- Print tools belong to customers. They never accept warehouse stock movements and never offset `Khuôn in` fees.
- Sales users do not see the `Vật tư`, `Trục in`, or `Nhân viên` tabs in `Danh mục`.
