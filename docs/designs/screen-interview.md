# Screen contracts: settled answers

Status: **Settled 2026-11-10.** All layout rules and previously open screen questions below are now owned by [ui-list-drawer-contract.md](ui-list-drawer-contract.md) and [frontend-feature-map.md](frontend-feature-map.md).

## Settled per-screen summary

1. **`catalog` (`Danh mục`)**: 5 tabs (`Đối tác`, `Vật tư`, `Sản phẩm`, `Trục in`, `Nhân viên`), 4-5 columns per list, `Lanes` removed from `Sản phẩm` list table and translated to `Số làn` inside the drawer (`v3-product-list-drops-lanes-2026-11-10`). Product create/edit uses progressive disclosure by `product_group`.
2. **`sales` (`Bán hàng`)**: Single list with 4 state tabs (`Tất cả`, `Báo giá nháp`, `Đã chốt`, `Đã hủy`), displaying `Khách hàng` + `Nhãn hàng`, `Trạng thái`, `Tổng cần thanh toán`, `Đã thu`, `Còn phải thu`. Drawer includes 4-row tax table, conditional Gate alert, and collapsed `<details>` for design file, child documents, and `Lịch sử sửa (n)`.
3. **`inventory` (`Kho`)**: Real phone-first (`390px`) screen with item search, period selector (`Hôm nay | Tuần | Tháng | Năm`), top balance card above movements, and `Phiếu gửi in` tab. **Resolved (`OPEN` closed):** Per `docs/business/roles.md` and `v3-seven-roles-one-gate-2026-11-06`, Warehouse opens `/inventory` and `/me` only, so Warehouse initiates `Phiếu nhận hàng` (`PN`) drafts and `Phiếu giao hàng` (`PX`) drafts from `/inventory`; Accountant posts `PN` drafts from `/purchase` or `/inventory`.
4. **`purchase` (`Mua hàng`)**: Single `PO` list with status and origin filters (`Theo đơn` / `Nhập kho`). **Resolved (`OPEN` closed):** Warehouse never opens `/purchase`; `PN` drafts are initiated by Warehouse on `/inventory` and posted by Accountant on `/purchase` or `/inventory`.
5. **`production` (`Sản xuất`)**: Dual mode per device — Desktop `Kanban` (with `Danh sách` toggle) for `director` and `workshop_manager`; phone (`390px`) card list (`Việc của tôi` + Telegram card links, no Kanban) for `technician`.
6. **`money` (`Tài chính`)**: 3 tabs (`Công nợ`, `Phiếu thu`, `Phiếu chi`). Top `Tổng phải thu` / `Tổng phải trả` totals appear on the `Công nợ` tab only. Director-only approval on `customer_refund` `PC` vouchers.
7. **`me` (`Công và lương`)**: Read-only phone-first card screen showing `Kỳ hiện tại`, days worked, total paid, and chronological `PC` (`salary`) vouchers. **Resolved (`OPEN` closed):** All 7 roles share the exact same personal pay fields on `/me`; Director receives no special extra panel on `/me`.
