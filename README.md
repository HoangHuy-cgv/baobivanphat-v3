# Bao Bì Vạn Phát v3

Rebuild of the Vạn Phát packaging system: orders, buying, stock, production, delivery, money.
Vietnamese UI, English backend codes, one concept per word.

Status 2026-11-19: `/catalog` and `/purchase` (including the `Gia công in lụa` print tab) ship every row. `/quotations` ships three of four rows. `/sales` and `/money` (with `/blowing`) are mounted, and most of their rows stay planned. `/inventory` and `/me` are shells. `/production` and `/floor/*` are not built. See `docs/FEATURES.md`. Production deploy is configured. Remote `HoangHuy-cgv/baobivanphat-v3`, private.

## What this repo is

| | |
| :--- | :--- |
| Business | Bao Bì Vạn Phát, flexible packaging: laminated pouches and rolls, single-film pouches, stocked laundry pouches |
| Devices | office on desktop web; warehouse and technician on a phone |
| Baseline studied | `frappe/erpnext` v16 + `frappe/frappe` v16, vocabulary and document shape only |
| Policy | Dune: one directory per feature, the checks decide, and the reviewer subagent advises |
| Accounting | statutory books stay outside; the data is shaped so they can be produced later |

## First read, in this order

1. `AGENTS.md` & `docs/tech/module-spec.md` - code shape: modules, imports, writers, checks, and UI spec. It owns no business rule.
2. `docs/business/glossary.md` - one code, one label, for every concept.
3. `docs/business/flow.md` - the sales order is the root; everything hangs off it.
4. `docs/business/supply.md` - buying, stock, printing, production.
5. `docs/business/money.md` - cash vouchers, the two prepaid gates, refunds, accounting readiness.
6. `docs/business/roles.md` - seven roles, one role per person who uses the app.
7. `docs/business/catalog.md` - partners, products and materials, tooling, and the pouch matrix in section 4.
8. `docs/designs/ui-contract.md` - the operating model and viewport, the mandatory UI laws, design tokens, shared UI primitives, the six screen states, and the Definition of Done for a screen.
9. `docs/FEATURES.md` - what gets built, in what order, with what proof.
10. `docs/tech/stack.md` - versions, free-tier limits, vendor skills, official docs.
11. `docs/decisions.tsv` - why each rule exists, dated.
12. `docs/business/README.md` - the operating model in one screen: each concept and the file that owns it.
13. `docs/tech/labels.md` - the label pipeline from glossary row to view.

## What to read

Start with `AGENTS.md` for how to work. The list above is the order for a first read, not for every task; `AGENTS.md` owns the commands, boundaries, and merge loop.

## What is still open

`docs/BACKLOG.md` owns open work, one row per item with the count that makes it open. No business question is open; answered rules are in `docs/decisions.tsv`.
