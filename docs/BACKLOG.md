# Open work

One row per item. The middle column is the fact that makes it open, with a number. Delete a row when
its proof lands; do not mark a row done.

| Item | Open because | Proof it closed |
| :--- | :--- | :--- |

| Delivery notes (`PX`) | Next slice after the inventory module. `delivery` and `delivery_line` hold 0 rows and `/api/inventory` serves 0 `PX` endpoint, while the readiness and payment guards and the signed-slip photo have no home. The silk-pending delivery lock rule stays in [supply.md §3](business/supply.md) unchanged | one `PX` for a stock or supplier-purchase order and several for a production order whose delivered total equals its produced quantity, with the readiness guards, the photo, a browser spec, and a PNG at the desktop viewport |
| Phone role snapshots at 390x844 | `scripts/control-v3.mjs` now supports `--viewport mobile` (`390x844`), but the warehouse and worker `/floor/*` screens are not built yet | one `--viewport mobile` `snapshot` artifact per phone role at 390x844 |
| Unshipped screens & standalone floor pages | `Kho` (`/inventory`) and `/me` still render Stage 1 placeholder stubs inside `src/modules/access/entry.tsx` even though `/api/inventory` already serves the stock balance (item x warehouse), the stock card, and the direct `KK` adjustment, while the `/floor/inventory` phone micro-page has no module `entry.tsx` yet | a module `entry.tsx` for each screen, its recipe in `docs/features/`, its e2e spec green, and a PNG at the viewport it ships for |

| Purchase and sales documents across Vạn Phát, Máy thổi, Tuệ Nhi, and customers | No purchase or sales document exists between the three parties, so the [money.md §6](business/money.md) blowing close takes accountant-entered revenue and cost as a bridge | one document per trade direction, and the close derives revenue and cost from them |
| Post-sale cylinder charge | [money.md §3.1](business/money.md) states that a cylinder added after `Chốt đơn` is a separately approved tool charge on the existing order, approved by the director or the accountant, but no charge document stores it and no approval path exists | one approved charge document that adds to an existing `sale` order, and a browser spec proving either approver can post it |
| Pouch five-field matrix has no owner | `docs/business/glossary.md` section 5 names `docs/business/catalog.md` for the full matrix and its compatibility rules, and catalog.md holds neither: it is 44 lines covering only the product lines and the dual-entry taxonomy | one compatibility matrix in the doc that owns it, cited from a row in `docs/tech/gates.md` |
| Root file registers a module | `docs/tech/gates.md` row 31 cites `api/index.ts#import.meta.glob` and `app/main.tsx#import.meta.glob`, which are source anchors, so no check fails when someone imports a module into a root file directly | a check that fails on a manual import and passes on the tree |
| UI law 2, column header alignment | The law lives in `AGENTS.md` and `docs/designs/ui-contract.md` and no script or lint enforces it, because each table aligns its own headers | a decision naming the component that owns alignment, then a check that fails on a table whose headers disagree with its cells |
| UI law 3, one print icon | The shared print button is prose only, and no check rejects a borderless custom button in a drawer | a check that fails on a custom print button and passes on the shared `Drawer` icon |
| Permission guards are mocked | `tests/unit/tla-statechart-invariants.test.ts` sets `allowed: () => true` and `mayOpenQuotations: () => true`, so no permission guard is asserted while the statecharts claim guards stay aligned | a test where a forbidden role is refused with 403 on convert and post, or the claim removed |
| Cloudflare state inside the checkout | `.cloudflare/state` and `.cloudflare/state-e2e` hold host state inside the repo tree, gitignored | the state moved to a host state path, or the exception recorded in `docs/tech/gates.md` |
