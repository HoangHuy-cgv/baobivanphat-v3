# Open work

One row per item. The middle column is the fact that makes it open, with a number. Delete a row when
its proof lands; do not mark a row done.

| Item | Open because | Proof it closed |
| :--- | :--- | :--- |
| Phone viewport in the verification harness | `scripts/control-v3.mjs` renders 1920x1080 desktop only. Warehouse, technician, and worker are phone roles at 390x844 | one `snapshot` artifact per phone role at 390x844 |
| Unshipped screens & standalone floor pages | `src/modules/access/views/screens.ts` has no `entry.tsx` for `Kho & Mua hàng`, `Sản xuất`, `/me`, or the Telegram-linked `/floor/*` micro-pages; the `Tài chính` UI slice is built but not committed | Stages 4-7 in `docs/designs/frontend-feature-map.md`: route/micro-page coverage, feature recipes, and E2E + PNG proof |
| Purchase and sales documents across Vạn Phát, Máy thổi, Tuệ Nhi, and customers | No purchase or sales document exists between the three parties, so the [money.md §6](business/money.md) blowing close takes accountant-entered revenue and cost as a bridge | one document per trade direction, and the close derives revenue and cost from them |
