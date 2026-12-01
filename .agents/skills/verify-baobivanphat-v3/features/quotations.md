# Quotation requests (Xin giá)

The pricing queue for items with no catalog price: sales or accounting requests, the workshop or director prices, and an accepted quote converts into a product plus a draft order. Proving spec: `tests/e2e/quotations.spec.ts`.

## Sub-features

- `quote-request` request pricing in multiple lines strictly for uncataloged or unpriced items in one group and one print type ([flow.md §1](../../../docs/business/flow.md)).
- `quote-price` price each line with quantity as workshop or director, or reject it ([flow.md §1](../../../docs/business/flow.md)).
- `quote-convert` convert an accepted quote to a product plus a draft sales order ([flow.md §1.2](../../../docs/business/flow.md)).

## How to get to it (user POV)

- Sign in as sales, accountant, or director; open the Xin giá sidebar entry; the pending-price queue appears with its pinned header.

## Driving it with control-v3

- Open the hub authorized: `node scripts/control-v3.mjs open /quotations --phone 0901000003 --expect-screen "Xin giá" --expect-no-text "Không có quyền"` — exits `0`, lands on Xin giá through the sidebar with a dev session (measured 2026-12-01).
- Open the create drawer: `node scripts/control-v3.mjs snapshot /quotations --phone 0901000003 --expect-screen "Xin giá" --expect-no-text "Không có quyền" --click quote-create-open --before --out .audit/evidence/quotations` — exits `0`; the before frame shows the pending-price queue, the after frame shows the Tạo xin giá drawer (measured 2026-12-01).

## Gotchas

- Adding the first line locks the other product groups; a request stays in one group.
- Rotogravure lines carry their cylinder state and colour count; a quote confirms only for an active customer.
