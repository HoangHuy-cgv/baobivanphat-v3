# Bao Bi Van Phat v3

A new build of the Vạn Phát flexible-packaging system. Not a refactor of v2 and not a copy of v2 files.
v2 is read as business evidence only.

## Control plane

- Source remote: GitHub `HoangHuy-cgv/baobivanphat-v3`, branch `main`. The repository is **private**; the Cursor GitHub App must be granted access to it before a cloud agent can clone.
- The stack is **not chosen**. The operator decides it with the agent. No framework, database, or deploy tool is assumed by these documents.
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
| `docs/business/roles.md` | Six roles, permission matrix, screen access | Before gating an action or a screen |
| `docs/business/example-order.md` | One order from draft to settled, with the rejects a build must produce | Before calling a build done |
| `docs/business/example-routes.md` | The numbers behind the other five flows and the side-flow checks; the source for the flow diagrams | Before drawing or checking a flow diagram |
| `docs/business/verification.md` | The checks that prove the side flows; the checklist behind the coverage rule | Before calling a rule verified |
| `docs/FEATURES.md` | Every feature with goal, done when, see what, owning doc | Before starting work on a feature |
| `docs/decisions.tsv` | Every **active** decision, dated | Before changing a rule |
| `docs/decisions-archive.tsv` | Superseded decisions. History, never input | Only to answer "why was this changed" |
| `docs/migration/v2-to-v3.md` | Table, column, code, and screen renames from v2 | Only when reading v2 data or v2 code |
| `docs/BACKLOG.md` | Open work, split by who can close it | Before starting anything unfinished |
| `docs/OPEN-QUESTIONS.md` | Business questions that block a doc section | When a rule is missing |
| `docs/tech/cloudflare-2026.md` | Platform facts with dates, free-tier numbers, and the stack proposal. **Not a decision**; the operator owns the stack | Before choosing a Cloudflare product |
| `docs/tech/dune-2026.md` | What Dune is, and the four rules it suggests for POLICY §2-3. **Not a decision** | Before changing a module rule |
| `docs/tech/data-hygiene-2026.md` | Retention, index, and compression plan for the free tier. **Not a decision** | Before adding a report, an index, or an upload |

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

Code checks are added here when the stack is fixed. Until then, a pull request may claim the
document checks are green and nothing more.

## Coverage rule

A rule that appears in neither `docs/business/example-order.md`, `docs/business/example-routes.md`, nor a
`Must reject` cell is **unverified**.
It may be true, but nothing in this repo shows it. The cells live in
[supply.md §4](docs/business/supply.md#4-route-and-step-matrix), one per group and route, and in
[flow.md §4.1](docs/business/flow.md#41-two-origins) for the `stock` origin. The side flows are tracked in
[verification.md §1](docs/business/verification.md#1-the-sixteen-checks); a row there counts only once it
points at a step or a reject row.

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

These are incomplete on purpose. The agent resolves them with the operator while building; they are not
document defects to be filled in by guesswork. The list has one home,
[BACKLOG.md §1](docs/BACKLOG.md#1-needs-a-technical-decision); this file does not repeat it.
