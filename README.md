# baobivanphat-v3

Rebuild of the Vạn Phát packaging system: orders, buying, stock, production, delivery, money.
Vietnamese UI, English backend codes, one concept per word.

Status 2026-11-11: **`platform`, `access`, `catalog`, `quotations`, `sales`, and the `money` backend landed**. The `inventory`, `money` UI, `production`, `me`, and floor pages remain. Stack chosen: Cloudflare free, see `docs/tech/stack.md`.
`pnpm dev` serves the app on port 5173 and `pnpm check` runs the code and document checks. Production deploy is configured; this branch is not deployed by this cleanup. Remote `HoangHuy-cgv/baobivanphat-v3`, private.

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

1. `AGENTS.md` & `docs/tech/module-spec.md` - code shape: modules, imports, writers, checks, and UI spec. It owns no business rule.
2. `docs/business/glossary.md` - one code, one label, for every concept.
3. `docs/business/flow.md` - the sales order is the root; everything hangs off it.
4. `docs/business/supply.md` - buying, stock, printing, production.
5. `docs/business/money.md` - cash vouchers, the two prepaid gates, refunds, accounting readiness.
6. `docs/business/roles.md` - seven roles, one role per person who uses the app.
7. `docs/business/catalog.md` - partners, products and materials, tooling, and the pouch matrix in section 4.
8. `docs/designs/ui-list-drawer-contract.md` - UI layout contract, design system tokens, drawer modes; `docs/designs/frontend-feature-map.md` - the Stage 0–7 record of how the shipped screens were built.
9. `docs/FEATURES.md` - what is still to build, with what proof; shipped screens live in `docs/features/`.
10. `docs/tech/stack.md` - versions, free-tier limits, vendor skills, official docs.
11. `docs/decisions.tsv` - why each rule exists, dated.

## What to read

Start with `AGENTS.md` for how to work. The list above is the order for a first read, not for every task; `AGENTS.md` says how to find the one section a task needs.

## What is still open

`docs/BACKLOG.md` owns open work, one row per item with the count that makes it open. No business question is open; answered rules are in `docs/decisions.tsv`.
