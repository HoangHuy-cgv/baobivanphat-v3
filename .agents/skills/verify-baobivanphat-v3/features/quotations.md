# Quotation requests (Xin giá)

The pricing queue for items with no catalog price: sales or accounting requests, the workshop or director prices, and an accepted quote converts into a product plus a draft order. Proving spec: `tests/e2e/quotations.spec.ts`.

## Sub-features

- Multi-line request strictly for uncataloged or unpriced items in one group and one print type ([flow.md §1](../../../docs/business/flow.md)).
- Workshop or director prices each line with quantity, or rejects it ([flow.md §1](../../../docs/business/flow.md)).
- Accepted quote converts to a product plus a draft sales order ([flow.md §1.2](../../../docs/business/flow.md)).

## How to get to it (user POV)

- Sign in as sales, accountant, or director; open the Xin giá sidebar entry; the pending-price queue appears with its pinned header.

## Driving it with control-v3

- Open the hub authorized: `node scripts/control-v3.mjs open /quotations --phone 0901000003 --expect-screen "Xin giá" --expect-no-text "Không có quyền"` — exits `0`, lands on Xin giá through the sidebar with a dev session (measured 2026-12-01).

## Gotchas

- Adding the first line locks the other product groups; a request stays in one group.
- Rotogravure lines carry their cylinder state and colour count; a quote confirms only for an active customer.
