# Purchasing (Mua hàng)

The buying hub: order-driven and stock purchase orders, goods receipt into stock, supplier returns with photo proof, and the silk-print shop flow. Proving spec: `tests/e2e/purchase.spec.ts`.

## Sub-features

- `po-order` buy against confirmed sales lines, with the material need suggested from the bill of materials ([supply.md §1.1](../../../docs/business/supply.md)).
- `po-stock` replenish shared stock with the warehouse derived by the line ([supply.md §1.1](../../../docs/business/supply.md)).
- `po-receipt` receive goods into stock with the actual received quantity and short-close ([supply.md §1.2](../../../docs/business/supply.md)).
- `po-return` send wrong goods back through a drawer with a reason and a small proof photo ([supply.md §1.2](../../../docs/business/supply.md)).
- `po-silk-job` run silk-screen print jobs to the outside shop with dispatch slip, returns, and payable on good returns ([supply.md §3](../../../docs/business/supply.md)).

## How to get to it (user POV)

- Sign in as accountant or director; open the Mua hàng sidebar entry; the purchase board appears with its print tab.

## Driving it with control-v3

- Open the hub authorized: `node scripts/control-v3.mjs open /purchase --phone 0901000003 --expect-screen "Mua hàng" --expect-no-text "Không có quyền"` — exits `0`, lands on Mua hàng through the sidebar with a dev session (measured 2026-12-01).
- Switch to the stock tab: `node scripts/control-v3.mjs snapshot /purchase --phone 0901000003 --expect-screen "Mua hàng" --expect-no-text "Không có quyền" --click purchase-tab-stock --before --out /srv/dev/artifacts/feature-map-purchase-log-2026-12-01` — exits `0`; the before frame shows the order-driven queue, the after frame shows the Mua vật tư kho view (measured 2026-12-01).
- Check for page errors: `node scripts/control-v3.mjs console /purchase --phone 0901000003 --expect-screen "Mua hàng" --out /srv/dev/artifacts/feature-map-purchase-log-2026-12-01` — exits `0` with no console errors and no page errors (measured 2026-12-01).
- Check for failed requests: `node scripts/control-v3.mjs network-log /purchase --phone 0901000003 --out /srv/dev/artifacts/feature-map-purchase-log-2026-12-01` — exits `0` with no failed requests (measured 2026-12-01).

## Gotchas

- Every live purchase line carries fixed VAT shown on the money drawer; the drawer preserves the board amounts.
- A return draft saves without its photo, but posting is refused until the photo is attached.
- Cancelling is refused while received quantity remains or posted allocations exist.
