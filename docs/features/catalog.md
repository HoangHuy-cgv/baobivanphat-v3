# `Danh mục`: master data

`Danh mục` is the one place where the factory's master data is created and corrected: partners, raw materials, products with their material recipe, rotogravure cylinder sets, employees, and the VAT rate. Six tabs share one screen, and each role sees only the tabs and buttons it may use. Every save is followed by a list of the fields that changed.

## Sub-features

- `catalog-tabs` switches between `Đối tác`, `Vật tư`, `Sản phẩm`, `Trục in`, `Nhân viên`, and `Cài đặt`; a role that may not use a tab does not see it.
- `catalog-partners` lists partners as `STT | Đối tác | Phân loại | Điều khoản | Phụ trách`, searches by name, code, or tax code, creates a customer, supplier, or dual-role partner in a drawer, and opens any row into a view drawer with `Sửa` and, for the Director, `Ngưng dùng`.
- `catalog-partner-terms` sets a customer's `Trả trước` / `Trả sau` terms, keeps the customer's suggested `Thương hiệu`, and keeps the supplier kind (for silk-screen suppliers the terms are fixed at `Trả sau`).
- `catalog-partner-authority` limits `Kinh doanh` to `Đối tác` and their own customers with the supplier half hidden, lets `Kế toán` create and edit the supplier half and materials, and keeps dual-role creation, payment-mode changes, and `Ngưng dùng` with the Director.
- `catalog-products` lists products as `STT | Sản phẩm | Nhóm sản phẩm | Số làn | Bước phụ kiện`, creates a product per group (`Túi màng ghép`, `Cuộn màng ghép`, `Túi màng đơn`, `Túi NGCS`), and opens a row into a spec drawer that shows `Số làn`, `Bước phụ kiện`, `Kiểu in`, `Kiểu túi`, `Khổ màng / Khổ TP`, `Giá bán`, and `Phí khuôn in chờ thu` when one is pending.
- `catalog-product-refusals` refuses an incompatible style/closure/feature combination, a roll web narrower than the finished width, a duplicate stock size-and-colour pair, and a selling price entered by `Quản lý xưởng`.
- `catalog-product-bom` edits the active `Định mức vật tư` inside the product drawer, saves it in place, and adds no second entry when the same lines are saved twice.
- `catalog-materials` lists materials as `STT | Tên vật tư | Nhóm | Quy cách | Đơn vị` and creates or edits one in a drawer.
- `catalog-print-tools` lists cylinder sets as `STT | Mã trục | Sản phẩm | Khách hàng | Vị trí`, saves the engraving code in capitals, and stores the location as one of `Kho Vạn Phát`, `Trang Tín`, `Kiến Tâm`, `Tuệ Nhi`, or `Khách đang giữ`.
- `catalog-employees` lists employees as `STT | Nhân viên | Số điện thoại | Vai trò | Trạng thái | Hành động`, hires one into an operational role (never `Giám đốc`), changes that role, offboards the employee, and — for the Director only — unlocks a locked row.
- `catalog-settings` shows the VAT rate in force today and its start date, and saves a new rate from a chosen date; documents dated before that date keep the old rate.
- `catalog-change-list` shows, under the table after a save, one line per changed field with the actor, the field, and the value before and after.

## How to get to it (user POV)

- Open `Danh mục` (`/catalog`) from the sidebar or from its card on `/`.
- Choose a tab: `Đối tác` (`catalog-tab-partner`), `Vật tư` (`catalog-tab-material`), `Sản phẩm` (`catalog-tab-product`), `Trục in` (`catalog-tab-print-tool`), `Nhân viên` (`catalog-tab-employee`), `Cài đặt` (`catalog-tab-settings`).
- Search inside the current tab with its own field: `Tìm kiếm đối tác`, `Tìm kiếm vật tư`, `Tìm kiếm sản phẩm`, `Tìm kiếm trục in`, `Tìm kiếm nhân viên`.
- Create with `Thêm đối tác` (`open-create-partner`), `Thêm vật tư` (`open-create-material`), `Thêm sản phẩm` (`open-create-product`), `Thêm trục in` (`open-create-print-tool`), or `Thêm nhân viên` (`open-create-employee`).
- Click a row to open its view drawer: `Sửa` on a partner, `Sửa thông số` on a product, `Đổi vai` and `Cho nghỉ` on an employee, `Ngưng dùng` on a partner, and `Mở khóa` on a locked employee row.
- Page through long lists with `Trước` / `Sau` under the table.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Signed in as Director (`0901000003`) unless a bullet names another role. Director and `Kế toán` see all six tabs; `Quản lý xưởng` sees five (no `Cài đặt`); `Kinh doanh` sees only `Đối tác`.

- **Partner create, terms, deactivate, and the change list.** Open `Đối tác`, choose `Thêm đối tác`, create a customer, open the row, set the terms, then deactivate it and read the change list. Run `pnpm test:e2e tests/e2e/partner-master.spec.ts`. The creation drawer is captured with `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click open-create-partner`, which shows `Tên ngắn`, `Tên pháp lý`, `Mã số thuế`, the two role buttons, and the suggested `Thương hiệu`.
- **Partner authority per role.** Repeat the partner work as `Kinh doanh`, `Kế toán`, and `Giám đốc` and confirm each refusal. Run `pnpm test:e2e tests/e2e/partner-authority.spec.ts`.
- **Product spec across the four groups.** Open `Sản phẩm` (`node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-product`), create one product per group, and confirm the refusals and the price authority. Run `pnpm test:e2e tests/e2e/product-master.spec.ts`.
- **Material recipe on a product.** Create the materials, save two `Định mức vật tư` lines inside the product drawer, change a quantity, and save the same lines twice to confirm the second save adds nothing. Run `pnpm test:e2e tests/e2e/product-bom.spec.ts`.
- **Materials.** Create a material, edit it, and re-enter a duplicate name to read the refusal. Run `pnpm test:e2e tests/e2e/material-master.spec.ts`. The tab is captured with `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-material`, which shows `Thêm vật tư` and the material list opposite it.
- **Cylinder sets.** Open `Trục in` (`node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-print-tool`), fix a code typed in lower case, move a set between locations, and save a carried-over row that has no customer. Run `pnpm test:e2e tests/e2e/print-tool-master.spec.ts`.
- **Employees.** Hire, change the role, offboard, and confirm the offboarded employee can no longer sign in. Run `pnpm test:e2e tests/e2e/employee-master.spec.ts`. The tab is captured with `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-employee`.
- **VAT rate.** Open `Cài đặt` (`node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-settings`), read the rate in force and its date, save a new rate from a future date, and confirm the date that was saved. This tab has no browser spec yet; the snapshot is the whole proof.
- **Proof.** Reopen the saved row from its list, read the stored values, and keep the PNG plus ARIA pair under `test-results/evidence/`.

## Gotchas

- The partner list has no role filter. The only narrowing control on a tab is its search field, so a reader looking for `Khách hàng` / `Nhà cung cấp` filter chips is reading a screen that no longer exists.
- The product list header and the drawer both say `Số làn`, and the number is never typed by hand: it follows the membrane widths, closure, handle, and features. `STT` stays on every list on this screen by the decision of 2026-11-14, because a master row is counted against paper documents; the transaction lists on `Đơn hàng`, `Xin giá`, and `Phải thu` open on a domain column instead.
- The change list after a save is unlabeled: just rows of actor, field code, and `before → after`. A labelled `Lịch sử sửa (n)` section exists only inside the `Đơn hàng` and `Xin giá` drawers, not on `Danh mục`.
- `Kinh doanh` opens `Danh mục` and sees one tab, `Đối tác`, holding only their own customers; the terms column reads `Khách: Trả trước` or `Khách: Trả sau`, and supplier settings, supplier history, and the other five tabs are absent.
- `Cài đặt` is the one tab `Quản lý xưởng` cannot see, and it is the only place a VAT rate is changed.
- Only the Director may create a dual-role partner, switch a customer between `Trả trước` and `Trả sau`, or deactivate a partner, product, or material. `Kế toán` may run the whole supplier half of `Đối tác` and all of `Vật tư`.
- A silk-screen supplier is always `Trả sau` and refuses saving as `Trả trước`. Partner names ignore extra spaces and letter case, so a duplicate name is refused and saves nothing.
- A cylinder set belongs to a customer, never moves warehouse stock, and never offsets a `Khuôn in` fee. Three sets (`G4010806`, `G5021903`, `Z437761`) exist in every fresh seed.
- `Túi NGCS` keeps one stocked spout pouch per size-and-colour pair, so a second identical pair is refused.
- A product converted from `Xin giá` shows the quoted material as read-only reference until its first `Định mức vật tư` line is saved; then the reference disappears.
- Pagination, search, and the tab switch are independent: changing tab or search text returns the table to the first page.
