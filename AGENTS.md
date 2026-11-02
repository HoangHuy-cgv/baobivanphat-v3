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
| `docs/business/roles.md` | Seven roles, permission matrix, screen access | Before gating an action or a screen |
| `docs/business/example-order.md` | One order from draft to settled, with the rejects a build must produce | Before calling a build done |
| `docs/business/example-routes.md` | The numbers behind the other five flows; the source for the flow diagrams | Before drawing or checking a flow diagram |
| `docs/FEATURES.md` | Every feature with goal, done when, see what, owning doc | Before starting work on a feature |
| `docs/decisions.tsv` | Every **active** decision, dated | Before changing a rule |
| `docs/decisions-archive.tsv` | Superseded decisions. History, never input | Only to answer "why was this changed" |
| `docs/migration/v2-to-v3.md` | Table, column, code, and screen renames from v2 | Only when reading v2 data or v2 code |
| `docs/BACKLOG.md` | Open work, split by who can close it | Before starting anything unfinished |
| `docs/OPEN-QUESTIONS.md` | Business questions that block a doc section | When a rule is missing |
| `docs/tech/cloudflare-2026.md` | Platform facts with dates. **Not a decision**; Bin owns the stack | Before choosing a Cloudflare product |

## Never

- Run, import, or vendor Odoo or ERPNext code. They are read for vocabulary and document shape only.
- Invent a business rule or a label. `docs/business/` owns rules; `glossary.md` owns labels.
- Add a pouch style, seal, closure, or feature that is not in `pouch-matrix.md`.
- Delete or rewrite a row in `decisions.tsv`. Supersede it: move the old row to `decisions-archive.tsv` and add the new one.
- Read `decisions-archive.tsv` as input. A superseded decision is history, not a rule.
- Merge, push to main, or deploy without an explicit operator instruction.

## Verify

Documents today; code later. Three checks, three existing offline tools, no home-made scripts.

```
vale --glob='*.md' .
lychee .
qsv validate docs/decisions.tsv docs/decisions.schema.json
```

| Tool | Proves | Config | Version |
| :--- | :--- | :--- | :--- |
| Vale | banned wording and obsolete v2 identifiers | `.vale.ini`, `styles/House/` | 3.26.0 |
| lychee | every cross-file link and its anchor resolves | `lychee.toml` | 0.24.2 |
| qsv | every decision row has the declared shape | `docs/decisions.schema.json` | 27.0.1 |

A cross-file reference is a real link: `[supply.md §5.3](business/supply.md#53-material-need)`.
A reference written as plain text is not checkable, so it is not allowed.

Duplicate decision ids are caught by a second qsv pass:

```
qsv dedup -s decision -D %TEMP%\decisions-dupes.tsv docs/decisions.tsv
qsv count %TEMP%\decisions-dupes.tsv
```

The count must be 0. The file holds only the header when no id repeats.

`docs/migration/**` and `glossary.md` are exempt from the Vale rules, because they must be able to name
what is banned.

Install, once per machine: download each release, extract, put on PATH, exclude the folder from Windows
Defender. Binaries on this machine live in `C:\Workspace\tools\{vale,lychee,qsv}`.

Code checks are added here by Bin when the stack is fixed. Until then, a pull request may claim the
document checks are green and nothing more.

## Coverage rule

A rule that appears in neither `docs/business/example-order.md` nor a `Must reject` cell is **unverified**.
It may be true, but nothing in this repo shows it. The cells live in
[supply.md §4](docs/business/supply.md#4-route-and-step-matrix), one per group and route, and in
[flow.md §4.1](docs/business/flow.md#41-two-origins) for the `stock` origin.

When a rule is added to a business doc, one of two things happens in the same change:

1. the worked example gains a step that exercises it, or
2. the matrix cell gains a refusal the build must produce.

This is the only defence against a doc that is internally consistent and wrong about the factory.

## ERPNext is the map

ERPNext is the blueprint, not the product. Its document shapes, states, and flows are the road; the
factory's business logic is built on top of that shape so the build does not drift.

Apply ERPNext **minimally**: one field more than the factory needs is a defect. `docs/business/glossary.md`
§17 is the map and is mandatory reading, not a footnote. If a document, a state, or a flow has no ERPNext
equivalent, stop and add a decision row that says why v3 differs.

## Open items

These are incomplete on purpose. Bin resolves them with the operator while building; they are not
document defects to be filled in by guesswork.

| Item | Why it is open |
| :--- | :--- |
| `supplier_return` shape | States exist in the glossary; the document shape is not written |
| Job card claim flow | M10 states the behaviour; the claim, timeout, and reassignment rules are not written |
| `bom_json` | BOM as one JSON column or as rows. Decides how material need is computed |
| `price_vnd` | Where a product selling price is stored. Printing sits inside that price, so there is no separate print price |
| `tax_code` | Buyer and supplier tax code, needed for e-invoice readiness |
| `design_file` | Design file state on the line: none, new, reprint, reprint and edit |
