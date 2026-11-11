# Open work

One row per item. The middle column is the fact that makes it open, with a number. Delete a row when
its proof lands; do not mark a row done.

| Item | Open because | Proof it closed |
| :--- | :--- | :--- |
| Phone viewport in the verification harness | `scripts/control-v3.mjs` renders 1920x1080 desktop only. Warehouse, technician, and worker are phone roles at 390x844 | one `snapshot` artifact per phone role at 390x844 |
| `Xin giá` & `Đơn hàng` separation + UI rebuild (Stages 1-3) | Current `/sales` UI & backend (`09330a4`) merged quotation into `sales_order.draft`, omitted `/quotations` (`Xin giá`), lacks same-group/same-print/customer-ownership locking, tooling table row visibility, decimal `kg`/`meter`, `Thương hiệu` labeling, `postpaid` receivable tracking (`order-view.ts:108`), and Stage 1 `200px` `.field-open` shell kit | Stages 1-3 Done predicates in `docs/designs/frontend-feature-map.md` pass with PNG + E2E proof + updated `docs/features/sales-order-create.md` & `Xin giá` recipe |
| Unshipped screens & standalone floor pages | `src/modules/access/views/screens.ts` lacks shipped routes for `Xin giá`, `Kho & Mua hàng`, `Tài chính`, `Sản xuất`, standalone Telegram-linked `/floor/*` micro-pages, and `/me` | Stages 4-7 in `docs/designs/frontend-feature-map.md`: route/micro-page coverage, feature recipes, and E2E + PNG proof |
