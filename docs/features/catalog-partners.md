# Partner master and role authority

Partner master lets authorized users create and edit customers, suppliers, or dual-role partners, filter by role, set each role's payment mode, maintain customer brand suggestions, and inspect field-by-field change history.

## Sub-features

- `partner-create` adds a customer, supplier, or dual-role partner (`Trả trước` by default for customers; `Trả sau` for silk-screen suppliers).
- `partner-filter` switches the list between `Tất cả`, `Khách hàng`, and `Nhà cung cấp`.
- `partner-edit-history` updates partner identity, suggested `Thương hiệu`, and role settings, logging one entry in `Lịch sử sửa` per changed field.
- `partner-payment-mode` allows only the Director to switch a customer between `Trả trước` and `Trả sau`.
- `partner-role-authority` scopes Sales (`Bán hàng`) strictly to their own `Đối tác` (`Khách hàng`) view and hides supplier details, lets Accountant (`Kế toán`) add/edit supplier fields without mutating customer fields, and reserves dual-role creation and `Ngưng dùng` for the Director.

## How to get to it (user POV)

- Open `Danh mục` (`/catalog`) from the sidebar and stay on tab `Đối tác` (`catalog-tab-partner`).
- Filter rows using `Tất cả` (`partner-filter-all`), `Khách hàng` (`partner-filter-customer`), or `Nhà cung cấp` (`partner-filter-supplier`).
- Choose `Thêm đối tác` (`open-create-partner`) to open the creation drawer.
- Click any partner row (`partner-row`) to open its view drawer, then choose `Sửa` (`partner-edit-open`) or `Ngưng dùng` (`partner-deactivate`).

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Signed in as Director (`0901000003`), Accountant (`0901000002`), or Sales (`0901000004`).

- **Open partner creation drawer.** Open `Danh mục` and choose `Thêm đối tác`. Run `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click open-create-partner`. The drawer renders `Tên đối tác`, `Tên pháp lý đầy đủ`, `Mã số thuế`, suggested `Thương hiệu`, role checkboxes, and payment modes.
- **Create, filter, edit, switch payment mode, and deactivate.** Create a customer, add a supplier role in a second step, filter by `Khách hàng` and `Nhà cung cấp`, toggle payment mode as Director, and verify `Lịch sử sửa`. Run `pnpm test:e2e tests/e2e/partner-master.spec.ts`.
- **Verify role boundaries.** Confirm Accountant is refused when touching customer fields or dual-role creation, Director preserves both roles cleanly, and Sales sees only own customers on tab `Đối tác` without supplier tabs or supplier history. Run `pnpm test:e2e tests/e2e/partner-authority.spec.ts`.
- **Proof.** Reopen a modified partner row from the list and expand `Lịch sử sửa`, verifying stored values and author name.

## Gotchas

- Partner names ignore extra spaces and letter casing; entering a duplicate name shows a refusal without saving a second partner.
- A silk-screen supplier (`Cơ sở in lụa`) is always `Trả sau` and refuses saving as `Trả trước`.
- Sales users open `Danh mục` seeing only the `Đối tác` tab (`Khách hàng` assigned to themselves); saving a shared partner owned by both Sales and Accountant preserves hidden supplier settings.
