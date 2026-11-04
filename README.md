# baobivanphat-v3

Rebuild of the Vạn Phát packaging system: orders, buying, stock, production, delivery, money.
Vietnamese UI, English backend codes, one concept per word.

Status 2026-11-03: **`platform` and `access` landed**. Stack chosen: Cloudflare free, see `docs/tech/stack.md`.
`pnpm dev` serves the app and `pnpm check` runs the code and document checks. No deploy. Remote `HoangHuy-cgv/baobivanphat-v3`, private.

## What this repo is

| | |
| :--- | :--- |
| Business | Bao Bì Vạn Phát, flexible packaging: laminated pouches and rolls, single-film pouches, stocked laundry pouches |
| Volume | 1–10 sales orders a day, 1–20 delivery notes a day, 5–10 office users |
| Devices | office on desktop web; warehouse and technician on a phone |
| Baseline studied | `frappe/erpnext` v16 + `frappe/frappe` v16, vocabulary and document shape only |
| Policy | Dune: one directory per feature, rules enforced by checks, not by review |
| Accounting | statutory books stay outside; the data is shaped so they can be produced later |

## First read, in this order

1. `docs/POLICY.md` - code shape: modules, imports, writers, checks. It owns no business rule.
2. `docs/business/glossary.md` — one code, one label, for every concept.
3. `docs/business/pouch-matrix.md` — a pouch is five fields, not one.
4. `docs/business/flow.md` — the sales order is the root; everything hangs off it.
5. `docs/business/supply.md` — buying, stock, printing, production.
6. `docs/business/money.md` — three amounts, one wallet, FIFO, refunds, accounting readiness.
7. `docs/business/roles.md` — six roles, one role per person who uses the app.
8. `docs/business/example-order.md` — one order, step by step, with what a build must reject.
9. `docs/business/example-routes.md` — the numbers behind the other five flows and the side-flow checks.
10. `docs/FEATURES.md` - what gets built, in what order, with what proof.
11. `docs/tech/stack.md` - versions, free-tier limits, vendor skills, official docs.
12. `docs/decisions.tsv` - why each rule exists, dated.
13. `docs/migration/v2-to-v3.md` - only when reading v2 data or v2 code.

## Diagrams

- [Vòng đời một đơn hàng](docs/diagrams/order-lifecycle.html)
- [Sáu luồng sản phẩm](docs/diagrams/six-flows.html)
- [Dòng tiền](docs/diagrams/money-flow.html)
- [Sổ kho và hai địa điểm](docs/diagrams/stock-ledger.html)
- [Mua hàng: hai nguồn, nhận, trả](docs/diagrams/buying.html)
- [Phân quyền và màn hình](docs/diagrams/roles-screens.html)

## What to read

Start with `AGENTS.md` for how to work. The list above is the order for a first read, not for every task; `AGENTS.md` says how to find the one section a task needs.

## What is still open

`docs/BACKLOG.md` owns open work. No business question is open; answered rules are in
`docs/decisions.tsv`.
