# Bao Bi Van Phat v3

A new build of the Vạn Phát flexible-packaging system. Not a refactor of v2 and not a copy of v2 files.
v2 is read as business evidence only.

## Control plane

- Source remote: GitHub `HoangHuy-cgv/baobivanphat-v3`, branch `main`. The repository is **private**; the Cursor GitHub App must be granted access to it before a cloud agent can clone.
- The stack is **not chosen**. Bin decides it. No framework, database, or deploy tool is assumed by these documents.
- `docs/` is written before code. A module does not exist until its business doc exists.

## Docs own the rules

| File | Owns | Read it when |
| :--- | :--- | :--- |
| `docs/POLICY.md` | Module boundaries, Dune rules, derived values, money boundary, document tree | Before adding a module, a table, or a cross-module import |
| `docs/business/glossary.md` | Every code and label | Before naming anything |
| `docs/business/pouch-matrix.md` | Pouch construction, seal, closure, features, dimensions | Before touching the product form or a spec check |
| `docs/business/flow.md` | Sales order lifecycle, quantity ledger, work orders, deliveries, cancel | Before touching order state or quantity |
| `docs/business/supply.md` | Groups, spec and BOM, routes, procurement, inventory, print, production | Before touching buying, stock, or the floor |
| `docs/business/money.md` | Three amounts, wallet, FIFO, prepaid block, payables, refunds, VAT, accounting readiness | Before touching any amount |
| `docs/business/roles.md` | Eight roles, permission matrix, screen access | Before gating an action or a screen |
| `docs/FEATURES.md` | Every feature with goal, done when, see what, owning doc | Before starting work on a feature |
| `docs/decisions.tsv` | Every operator decision, dated | Before changing a rule |
| `docs/migration/v2-to-v3.md` | Table, column, code, and screen renames from v2 | Only when reading v2 data or v2 code |

## Never

- Run, import, or vendor Odoo or ERPNext code. They are read for vocabulary and document shape only.
- Invent a business rule or a label. `docs/business/` owns rules; `glossary.md` owns labels.
- Add a pouch style, seal, closure, or feature that is not in `pouch-matrix.md`.
- Store a derived value twice. `POLICY.md` §4 lists the only allowed single sources.
- Delete or rewrite a row in `decisions.tsv`. Supersede it with a new row.
- Merge, push to main, or deploy without an explicit operator instruction.

## Verify

No verification command exists yet, because no stack has been chosen. Bin writes this section when the
stack is fixed: one command that runs the checks from `POLICY.md` §3.

Until that section has a command, no pull request may claim CI is green.
