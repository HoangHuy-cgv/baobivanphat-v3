# Open work

One row per item. The middle column is the fact that makes it open, with a number. Delete a row when
its proof lands; do not mark a row done.

| Item | Open because | Proof it closed |
| :--- | :--- | :--- |
| Phone viewport in the verification harness | `scripts/control-v3.mjs` renders 1920x1080 desktop only. Warehouse, technician, and worker are phone roles at 390x844 | one `snapshot` artifact per phone role at 390x844 |
| Frontend UI rebuild (Stages 1-3) | `platform`, `access`, `catalog`, and `sales` views predate `docs/designs/ui-list-drawer-contract.md` and lack the `200px` desktop shell, frameless `16px` `.field-open` kit, conditional product fields, and the `540px` `Đơn hàng` cockpit drawer | Stages 1-3 Done predicates in `docs/designs/frontend-feature-map.md` pass with PNG + E2E proof |
| Unshipped screens & standalone floor pages | `src/modules/access/views/screens.ts` lacks shipped routes for `Kho & Mua hàng`, `Tài chính`, `Sản xuất`, standalone Telegram-linked `/floor/*` micro-pages, and `/me` | Stages 4-7 in `docs/designs/frontend-feature-map.md`: route/micro-page coverage, feature recipes, and E2E + PNG proof |
