# Open work

One row per item. The middle column is the fact that makes it open, with a number. Delete a row when
its proof lands; do not mark a row done.

| Item | Open because | Proof it closed |
| :--- | :--- | :--- |

| Delivery notes (`PX`) | Next slice after the inventory module. `delivery` and `delivery_line` hold 0 rows and `/api/inventory` serves 0 `PX` endpoint, while the readiness and payment guards and the signed-slip photo have no home. The silk-pending delivery lock rule stays in [supply.md §3](business/supply.md) unchanged | one `PX` for a stock or supplier-purchase order and several for a production order whose delivered total equals its produced quantity, with the readiness guards, the photo, a browser spec, and a PNG at the desktop viewport |
| Unshipped screens | `Kho` (`/inventory`) and `/me` still render Stage 1 placeholder stubs inside `src/modules/access/entry.tsx` even though `/api/inventory` already serves the stock balance (item x warehouse), the stock card, and the direct `KK` adjustment | a module `entry.tsx` for each screen, its recipe in `docs/features/`, its e2e spec green, and a PNG at the desktop viewport |
| Production stage board (4 operation columns) | `/production` renders 5 state columns (`src/modules/production/`) instead of the 4 operation-stage columns (`Máy thổi`, `Ghép màng`, `Cắt túi`, `Phụ kiện`) settled in `v3-production-stage-board-rules-2026-11-22` | 4 operation columns on `/production` obeying all 6 rules in `v3-production-stage-board-rules-2026-11-22`, `docs/tech/production-api.md` updated, a browser spec green, and a PNG at 1920x1080 |

| Purchase and sales documents across Vạn Phát, Máy thổi, Tuệ Nhi, and customers | No purchase or sales document exists between the three parties, so the [money.md §6](business/money.md) blowing close takes accountant-entered revenue and cost as a bridge | one document per trade direction, and the close derives revenue and cost from them |
| Post-sale cylinder charge | [money.md §3.1](business/money.md) states that a cylinder added after `Chốt đơn` is a separately approved tool charge on the existing order, approved by the director or the accountant, but no charge document stores it and no approval path exists | one approved charge document that adds to an existing `sale` order, and a browser spec proving either approver can post it |
| Pouch five-field matrix has no owner | `docs/business/glossary.md` section 5 names `docs/business/catalog.md` for the full matrix and its compatibility rules, and catalog.md holds neither: it is 44 lines covering only the product lines and the dual-entry taxonomy | one compatibility matrix in the doc that owns it, cited from a row in `docs/tech/gates.md` |
