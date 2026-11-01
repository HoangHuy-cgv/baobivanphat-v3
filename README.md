# baobivanphat-v3

Rebuild of the Vạn Phát packaging system: orders, buying, stock, production, delivery, money.
Vietnamese UI, English backend codes, one concept per word.

Status 2026-11-01: **documents only**. No stack chosen, no code. Remote `HoangHuy-cgv/baobivanphat-v3`, private.

## What this repo is

| | |
| :--- | :--- |
| Business | Bao Bì Vạn Phát, flexible packaging: laminated pouches and rolls, single-film pouches, stocked laundry pouches |
| Volume | 1–10 sales orders a day, 1–20 delivery notes a day, 5–10 office users |
| Devices | office on desktop web, technician and worker on a phone |
| Baseline studied | `frappe/erpnext` v16 + `frappe/frappe` v16, vocabulary and document shape only |
| Policy | Dune: one directory per feature, rules enforced by checks, not by review |
| Accounting | statutory books stay outside; the data is shaped so they can be produced later |

## Read in this order

1. `docs/POLICY.md` — the constitution. Module shape, rules, derived values, money boundary.
2. `docs/business/glossary.md` — one code, one label, for every concept.
3. `docs/business/pouch-matrix.md` — a pouch is five fields, not one.
4. `docs/business/flow.md` — the sales order is the root; everything hangs off it.
5. `docs/business/supply.md` — buying, stock, printing, production.
6. `docs/business/money.md` — three amounts, one wallet, FIFO, refunds, accounting readiness.
7. `docs/business/roles.md` — eight roles, one role per person.
8. `docs/FEATURES.md` — what gets built, in what order, with what proof.
9. `docs/decisions.tsv` — why each rule exists, dated.
10. `docs/migration/v2-to-v3.md` — only when reading v2 data or v2 code.

## Non-negotiables

- The sales order is the root document. Receipts, work orders, print jobs, deliveries, and cash
  allocations are children. Many of each per order is normal.
- Stock is a ledger. The balance is derived and never written by hand.
- A work order has two origins: `sales` for a customer order, `stock` to rebuild inventory.
- One employee holds one role.
- The shop floor never sees money.
- No statutory ledger, no chart of accounts, no double entry.

## What is still open

- Stack, database, hosting, and the verify command: Bin's call, not written yet.
- Whether the company registers Thông tư 99/2025 or Thông tư 133/2016. Target is 99; 133 stays available
  as a per-entity setting.
- Cost of goods and gross margin: out of scope until the material, labour, and print cost source is agreed.
