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

Documents today; code later.

```
vale --glob='*.md' .
```

Vale is a single offline binary, no runtime. Download `vale_3.26.0_Windows_64-bit.zip` from
`github.com/vale-cli/vale/releases`, extract `vale.exe`, put it on PATH, run from the repo root.
On this machine Windows Defender quarantines the binary until its folder is excluded.

Rules live in `.vale.ini` and `styles/House/`:

1. `House.Banned` — banned wording, owned by `glossary.md` §16
2. `House.ObsoleteId` — obsolete v2 identifiers

`docs/migration/**` and `glossary.md` are exempt from both, because they must be able to name what is banned.

Code checks are added to this section by Bin when the stack is fixed. Until then, a pull request may
claim the document check is green and nothing more.

## Open items

These are incomplete on purpose. Bin resolves them with the operator while building; they are not
document defects to be filled in by guesswork.

| Item | Why it is open |
| :--- | :--- |
| `supplier_return` shape | States exist in the glossary; the document shape is not written |
| Job card claim flow | M10 states the behaviour; the claim, timeout, and reassignment rules are not written |
| `bom_json` | BOM as one JSON column or as rows. Decides how material need is computed |
| `price_vnd`, `print_price_vnd` | Where a product selling price and a print price are stored |
| `tax_code` | Buyer and supplier tax code, needed for e-invoice readiness |
| `design_file` | Design file state on the line: none, new, reprint, reprint and edit |
