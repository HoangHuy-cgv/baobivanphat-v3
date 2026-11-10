# Partner master and role authority

Partner master lets authorized users create and edit customers, suppliers, or dual-role partners under one `DT-NNNNN` code, filter by role, set each role's payment mode, and inspect field-by-field change history.

## Sub-features

- `partner-create` creates a customer or supplier with a sequential `DT` code and default `Trả trước` (`prepaid`) mode.
- `partner-filter` filters the partner list between `Tất cả`, `Khách hàng`, and `Nhà cung cấp`.
- `partner-edit-history` updates partner fields in the drawer and records one `Lịch sử sửa` row per changed field.
- `partner-payment-mode` lets the Director move a customer between `Trả trước` and `Trả sau`. A user without `set_customer_to_postpaid` who moves a customer to `Trả sau` gets `403` `no_permission`. A partner can hold both roles with different modes. A `silk` supplier stays `Trả sau`.
- `partner-role-authority` gives Sales the customer role and Accountant the supplier role. Accountant may add the supplier role to an existing customer when that save changes no customer-owned field. A save that also switches the customer to `Trả sau` is refused whole with `403` `no_permission` and writes nothing. Creating both roles at once, and deactivation (`Ngưng dùng`), stay with the Director.

## How to get to it (user POV)

- Open `/catalog` from the sidebar (`Danh mục`), stay on the default tab `Đối tác` (`catalog-tab-partner`).
- Filter rows with `Tất cả` (`partner-filter-all`), `Khách hàng` (`partner-filter-customer`), or `Nhà cung cấp` (`partner-filter-supplier`).
- Choose `+ Thêm đối tác` (`open-create-partner`) on the toolbar to open the create drawer.
- Choose any partner row (`partner-row`) to open its view drawer, then choose `Sửa` (`partner-edit-open`) to edit or `Ngưng dùng` (`partner-deactivate`) to deactivate.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Signed in as Director (`0901000003`) or Accountant (`0901000002`).

- **Open partner drawer.** Navigate to `/catalog` and click `+ Thêm đối tác`. Run `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click open-create-partner`. The `Thêm đối tác` drawer opens with `Tên đối tác`, `Tên pháp lý đầy đủ`, `Mã số thuế`, role checkboxes, and payment mode fields.
- **Create, filter, edit, payment mode, and deactivate.** Exercise the full partner lifecycle and verify that a dual-role partner appears under both `Khách hàng` and `Nhà cung cấp` filters and logs every changed field. A Director round trip `Trả trước` → `Trả sau` → `Trả trước` leaves two `customer_payment_mode` rows, one in each direction. An Accountant save that adds the supplier role and switches that customer to `Trả sau` together is refused with `403` `no_permission` and leaves the customer `Trả trước` with no supplier role. Run `pnpm test:e2e tests/e2e/partner-master.spec.ts`.
- **Verify role authority refusals.** Confirm that Accountant is refused when creating a customer-only or dual-role partner, that forbidden edits write nothing and spend no `DT` code, and that only Director can deactivate. Run `pnpm test:e2e tests/e2e/partner-authority.spec.ts`.
- **Proof.** Reopen a created partner row in the drawer and expand `Lịch sử sửa` (`change-log`), or inspect the captured PNG and ARIA JSON under `test-results/evidence/control-v3/`.

## Gotchas

- Partner names are normalized by case and spacing; creating a second partner whose name differs only by case or extra spaces is refused with `duplicate_name`.
- A `silk` supplier role (`Cơ sở in lụa`) is always `Trả sau` (`postpaid`); attempting to save it as `Trả trước` is refused.
- `sales` owns customer create/edit on own customers (`salesperson_id === me.id`) and shared identity, and opens strictly the `/catalog` `Đối tác` tab (`customer`-role only) once Stage 2 `UI-CATALOG` ships (pre-Stage-2 `/catalog` redirects `sales` via `screen-refusal`).
