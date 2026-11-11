# Partner master and role authority

Partner master lets authorized users create and edit customers, suppliers, or dual-role partners. It also filters the list by role, sets each role's payment mode, keeps customer brand suggestions, and shows field-by-field change history.

## Sub-features

- `partner-create` adds a customer, supplier, or dual-role partner. Customers default to `Trả trước`, and silk-screen suppliers to `Trả sau`.
- `partner-filter` switches the list between `Tất cả`, `Khách hàng`, and `Nhà cung cấp`.
- `partner-edit-history` updates partner identity, suggested `Thương hiệu`, and role settings. Each changed field writes one entry in `Lịch sử sửa`.
- `partner-payment-mode` lets only the Director switch a customer between `Trả trước` and `Trả sau`.
- `partner-role-authority` limits Sales (`Bán hàng`) to their own `Đối tác` (`Khách hàng`) view and hides supplier details. Accountant (`Kế toán`) can add and edit supplier fields without touching customer fields. Dual-role creation and `Ngưng dùng` stay with the Director.

## How to get to it (user POV)

- Open `Danh mục` (`/catalog`) from the sidebar and stay on tab `Đối tác` (`catalog-tab-partner`).
- Filter rows using `Tất cả` (`partner-filter-all`), `Khách hàng` (`partner-filter-customer`), or `Nhà cung cấp` (`partner-filter-supplier`).
- Choose `Thêm đối tác` (`open-create-partner`) to open the creation drawer.
- Click any partner row (`partner-row`) to open its view drawer. Then choose `Sửa` (`partner-edit-open`) or `Ngưng dùng` (`partner-deactivate`).

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Signed in as Director (`0901000003`), Accountant (`0901000002`), or Sales (`0901000004`).

- **Open partner creation drawer.** Open `Danh mục` and choose `Thêm đối tác`. Run `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click open-create-partner`. The drawer renders `Tên đối tác`, `Tên pháp lý đầy đủ`, `Mã số thuế`, suggested `Thương hiệu`, role checkboxes, and payment modes.
- **Create, filter, edit, switch payment mode, and deactivate.** Create a customer, add a supplier role in a second step, filter by `Khách hàng` and `Nhà cung cấp`, toggle payment mode as Director, and verify `Lịch sử sửa`. Run `pnpm test:e2e tests/e2e/partner-master.spec.ts`.
- **Verify role boundaries.** Confirm Accountant is refused when touching customer fields or dual-role creation. Confirm Director keeps both roles intact. Confirm Sales sees only own customers on tab `Đối tác`, with no supplier tabs or supplier history. Run `pnpm test:e2e tests/e2e/partner-authority.spec.ts`.
- **Proof.** Reopen a modified partner row from the list and expand `Lịch sử sửa`. Check the stored values and the author name.

## Gotchas

- Partner names ignore extra spaces and letter casing. Entering a duplicate name shows a refusal and saves no second partner.
- A silk-screen supplier (`Cơ sở in lụa`) is always `Trả sau` and refuses saving as `Trả trước`.
- Sales users open `Danh mục` and see only the `Đối tác` tab, with `Khách hàng` assigned to themselves. Saving a shared partner owned by both Sales and Accountant keeps the hidden supplier settings.
