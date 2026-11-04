# C4, the product BOM

Date: 2026-11-04
Role agent: `feature, refactoring` delegate
Commands: `pnpm check`, `pnpm verify`, then `pnpm exec playwright test tests/e2e/product-bom.spec.ts --reporter=list`
twice in a row on the same local dev D1 file.
Database: the same local D1 file across both spec runs. The dev seed now deletes `product` rows and
then `product_component` rows, in that order, so the delete guard on a stored version never blocks the
reset. `material`, `code_allocation`, and `change_log` stay append-only, so the `NVL` series continued
across the two runs (`NVL-00035` to `NVL-00040`).

## Brief as sent

> You are a subagent spawned by another session.
> Repo: `C:\Workspace\repos\work\baobivanphat-v3` (Windows, PowerShell, pnpm). Read `AGENTS.md` there
> first, then the files named below. Do not read `docs/decisions-archive.tsv` as input.
>
> # Task: C4, the product BOM. Editable, versioned, and a saved version is never edited in place.
>
> ## 1. Restate first
> Before any edit, state in your own reply: the operator's goal, the problem being solved, and the
> smallest change you expect to make. Do not wait for confirmation.
>
> ## 2. Goal
> A product's BOM (material consumption per unit of that product) must be editable from the `catalog`
> screen and carry versions. Saving a new version must leave the earlier version intact and still
> readable.
>
> ## 3. Done check (all four, each provable)
> 1. Two versions of one product exist through the screen, and after the second is saved the first
>    still reads back with exactly the lines it had. Proven by a new Playwright spec whose test title
>    names the new acceptance row numbers.
> 2. `docs/business/example-routes.md` section 7 gains rows numbered after 62: one Steps row (`7.1`)
>    proving the two-version read-back, and one `Must reject` row (`7.2`) proving that an attempt to
>    change a stored version is refused with a named code. Follow the letter convention in that
>    section's intro, where `a` succeeds and a later letter is the refused attempt. Also update the
>    sentence that states the check-number range, and the row list at the end of `catalog.md` section 3
>    if it now points at a range.
> 3. `docs/business/catalog.md` section 4 exists and owns the screen only, and
>    `docs/business/supply.md` section 2 states the version rule. Append exactly one row to
>    `docs/decisions.tsv`; never edit or delete a row.
> 4. `pnpm check` prints `13/13 checks passed`.
>
> ## 4. Proof the operator wants
> - The output of `pnpm check` with its real exit code.
> - The new spec run twice in a row on the same local database, both green, with the output pasted.
> - The earlier version read back after the later one is saved: show the values before and after.
> - The diff of the files you touched, and the ordered commit hashes.
> - Write the run log at `.opencode/runs/2026-11-04-c4-bom/` with `RUN.md` (brief as sent, the
>   playbook steps you followed, pre-flight verdict or the word `none`, commit hashes, and both spec
>   runs) plus one screenshot per new acceptance row, following the C3 phase 2 log at
>   `.opencode/runs/2026-11-04-c3-phase-2/RUN.md`.
>
> ## 5. What I already know (file pointers, not inlined context)
> - The rule owners: `docs/business/supply.md` section 2 (BOM layer, unit per product group, "never
>   converted by guesswork", the order line copies what it was created with). `docs/FEATURES.md` row
>   C4 and `docs/BACKLOG.md` item C4 state the deliverable. Existing decision rows that already fix the
>   shape: `docs/decisions.tsv` rows `v3-bom-child-rows-versioned-2026-11-03` (child rows on the
>   product, versioned), `v3-bom-unit-per-group-2026-11-01`, and `docs/tech/schema-decisions.md` row B6
>   (child table `product_component` on the product, versioned).
> - The action and actor: `roles.md` section 2 row "Create or edit a product, spec, or BOM" is held by
>   the workshop manager, action code `create_or_edit_product_spec_or_bom` in
>   `src/modules/access/model/permissions.ts`, enforced through `check-matrix.mjs`. The seeded workshop
>   manager is `NV-00005`, phone `0901000005`.
> - Code: `src/modules/catalog/schema.ts` (tables `partner`, `material`, `product`),
>   `src/modules/catalog/model/product.ts`, `src/modules/catalog/service/products.ts`,
>   `src/modules/catalog/views/CatalogPage.tsx`, `api/index.ts` (the route registry; the catalog
>   manifest `src/modules/catalog/manifest.ts` lists routes but no gate compares it to `api/index.ts`),
>   `src/modules/catalog/service/reset.ts` (deletes product rows only), `api/index.ts` dev seed route.
> - Tests: `tests/e2e/product-master.spec.ts` (title `49a-62 product master`), `tests/e2e/fixture.ts`
>   (`resetFixture` posts `/api/dev/seed` with the `x-seed-key` header), `playwright.config.ts` has no
>   `webServer`, so `pnpm dev` must already run on `http://localhost:5173`.
> - Gates: `scripts/check.mjs` (13 steps, including `vitest run`, `vale`, `lychee`,
>   `check-glossary.mjs`, `check-platform.mjs codes` and `change-log`), `scripts/check-boundaries.mjs`,
>   `scripts/check-matrix.mjs`.
> - Migrations: `drizzle/0000` to `0009`; the next is `0010_<snake_case_description>.sql`, with
>   `drizzle/meta/_journal.json` and the snapshot updated in the same commit. `scripts/db-migrate.mjs`
>   and `check-platform.mjs` only glob `drizzle/*.sql`.
> - Measured today: `pnpm check` is 13 of 13 on the current tree; migrations `0007` to `0009` are
>   applied to the local dev database but not to production.
>
> ## 6. Real constraints (each one is a hard stop if broken)
> - Do not change any existing product spec rule, refusal code, or acceptance row 49a to 62. The spec
>   `49a-62 product master` must stay green.
> - The new BOM version rule must not contradict `supply.md` section 2. If a sentence you need
>   contradicts it, stop and list the conflict instead of picking one.
> - A BOM row links the `material` row that a purchase line buys. Build no second item table and copy
>   no material name onto the row.
> - The BOM unit follows the product group and is never typed or converted. Derived, not stored as a
>   free choice.
> - The BOM stays on the `catalog` route. Do not add a screen or a route that `roles.md` section 3
>   would have to own.
> - Reuse the action `create_or_edit_product_spec_or_bom`. Add no permission, no role, and no new code
>   series or prefix.
> - `change_log` and `code_allocation` are written only through platform (`recordChange`,
>   `allocateCode`). `check-platform.mjs` fails the build if any file outside `src/modules/platform/`
>   names those tables.
> - Every backticked identifier you add under `docs/business/` needs a row in `glossary.md` or an entry
>   in `docs/business/glossary-allowlist.tsv`, or `check-glossary.mjs` fails.
> - Identifiers English, UI labels Vietnamese, one code and one label.
> - The dev seed must clear the new rows too, so the spec runs twice on one database and the numbers
>   stay a series shape (`SP-\d{5}`), never a literal.
> - Add no document. Add the section to the file that owns the rule.
> - Never weaken, skip, or suppress an existing test. `forbidOnly` is on in CI.
> - Commit locally in small ordered units (docs; migration and schema; model and service; screen;
>   spec and run log). Do not push, deploy, or apply any migration to production. Print no secret.
>
> ## 7. If the done check cannot be met
> Show the evidence and stop. Do not widen scope to reach a green check.
>
> ## 8. Report shape
> One short section each: what you built; what you chose and why; the throughput checkpoint
> (blocking first steps, independent workstreams, shared mutable state, smallest safe decomposition);
> the commands you ran with their real exit codes; the new row numbers and the spec title; open
> decisions; one sentence naming what you did not verify. No praise, no summary of your own diligence.

## Playbook steps followed

The Feature playbook, as copied from the poteto-mode skill:

1. `how` over the affected subsystem.
2. `architect` for parallel design exploration.
3. Write the throughput checkpoint as four todo items.
4. Delegate code-writing to the role agent for `feature, refactoring`.
5. Verify on the matching surface.
6. Rebase into small, ordered commits.
7. If the design is contested, `interrogate` before shipping.
8. Run **Opening a PR**.

How each step ran:

| Step | Verdict |
| :--- | :--- |
| 1. `how` | skip: the subsystem is `schema.ts`, `model/product.ts`, `service/products.ts`, `views/CatalogPage.tsx`, and `api/index.ts`, and the brief names every one. |
| 2. `architect` | skip: decision rows `v3-bom-child-rows-versioned-2026-11-03` and `docs/tech/schema-decisions.md` B6 already fix the shape: child rows on the product, versioned. |
| 3. Checkpoint | done, below. |
| 4. Delegate | skip: this delegate cannot spawn a subagent, so it owns the diff directly with the same review separation. |
| 5. Verify | done: `pnpm check` 13/13, `pnpm verify` 27/27, both spec runs green, the old `49a-62` spec green. |
| 6. Ordered commits | done: five commits, hashes below. |
| 7. `interrogate` | skip: no contested design; one table, one append-only save, one refusal route. |
| 8. Opening a PR | skip: the brief forbids a push, a deploy, and a merge. |

## Throughput checkpoint

- **Blocking first steps.** Baseline `pnpm check` before any edit, then docs, then migration and
  schema. The screen and the spec cannot land before the table exists.
- **Independent workstreams.** Docs, migration and schema, model and service, screen, spec are disjoint
  files but import each other in that order, so one owner is correct.
- **Shared mutable state.** `schema.ts`, `service/products.ts`, `views/CatalogPage.tsx`,
  `api/index.ts`, `service/reset.ts`, and `tests/e2e/product-bom.spec.ts` are single-writer files. No
  second writer ran in this session.
- **Smallest safe decomposition.** Five commits, each ending in a check. One table, one version counter,
  one refusal route, no header table, no second item table.

## Pre-flight verdict

`none`. No separate pre-flight reviewer ran. The tree was green under `pnpm check` before the first
commit, per the brief's measured note, but that pre-change output was not kept as a file.

## Commit hashes

| Order | Hash | Unit |
| :--- | :--- | :--- |
| 1 | `5cfdcf5` | docs: the BOM version rule, `catalog.md` section 4, rows 63a and 63b, one decision row, glossary rows |
| 2 | `355a306` | schema and migration: `product_component`, `0010_product_bom.sql`, journal and snapshot |
| 3 | `727a027` | model and service: `model/bom.ts`, version read and append, three routes, seed reset |
| 4 | `80baa2f` | screen: BOM version list and editor inside the product row |
| 5 | `83e50e0` | spec: `63a-63b BOM versions` |
| 6 | this log | `RUN.md`, both run outputs, both screenshots, `pnpm check` and `pnpm verify` output |

## Before run 1

The first attempt answered 404 because the running `cf dev` Worker had not picked up the new
`api/index.ts` routes. Touching `api/index.ts` made the Worker reload; `GET
/api/catalog/products/x/bom` then answered 401 `unauthorized` instead of a bare 404. The failed attempt
is not counted as a spec run.

## Run 1, same database

```text
Running 1 test using 1 worker

63a version 1 stored: NVL-00035 1.5, NVL-00036 0.25
63a version 1 after version 2: NVL-00035 1.5, NVL-00036 0.25
63a version 2 stored: NVL-00035 1.6, NVL-00036 0.25, NVL-00037 0.125
63b: a signed-in PATCH on stored version 1 answered 409 bom_version_locked; after reload version 1 still reads 1.5 and 0.25 and version 2 is still the latest
  ok 1 [chromium] › tests\e2e\product-bom.spec.ts:172:1 › 63a-63b BOM versions (9.5s)

  1 passed (10.1s)
```

## Run 2, same database

```text
Running 1 test using 1 worker

63a version 1 stored: NVL-00038 1.5, NVL-00039 0.25
63a version 1 after version 2: NVL-00038 1.5, NVL-00039 0.25
63a version 2 stored: NVL-00038 1.6, NVL-00039 0.25, NVL-00040 0.125
63b: a signed-in PATCH on stored version 1 answered 409 bom_version_locked; after reload version 1 still reads 1.5 and 0.25 and version 2 is still the latest
  ok 1 [chromium] › tests\e2e\product-bom.spec.ts:172:1 › 63a-63b BOM versions (9.3s)

  1 passed (10.0s)
```

Both runs start with `resetFixture`, which posts `/api/dev/seed`. The seed deletes `product` rows and
then `product_component` rows for every run, so version numbering restarts at 1 and the `NVL` series
continues because `material` rows are append-only. `SP` codes are not printed by this spec; the product
create helper asserts only the `SP-\d{5}` shape.

## Version 1 read back after version 2, values before and after

The product is a `laminated_roll`, so the derived unit is `m/m`.

| Moment | Version 1 lines | Version 2 lines |
| :--- | :--- | :--- |
| After the first save, run 1 | `NVL-00035 1.5`, `NVL-00036 0.25` | not saved |
| After the second save, run 1 | `NVL-00035 1.5`, `NVL-00036 0.25` (unchanged) | `NVL-00035 1.6`, `NVL-00036 0.25`, `NVL-00037 0.125` |
| After the second save, run 2 | `NVL-00038 1.5`, `NVL-00039 0.25` (unchanged) | `NVL-00038 1.6`, `NVL-00039 0.25`, `NVL-00040 0.125` |

The spec reads version 1 from `GET /api/catalog/products/{id}/bom` before and after the second save and
compares `code` plus `quantityMicros`. It also reloads the page after the refused PATCH and compares
version 1 again, then asserts version 2 is still the latest in the product list.

## Screenshot evidence

| Row | File | What the image shows |
| :--- | :--- | :--- |
| 63a | `63a-success.png` | Version 2 with three lines (`1.6`, `0.25`, `0.125`) above version 1 with its original two lines (`1.5`, `0.25`), and the editor prefilled from version 2. |
| 63b | `63b-refused.png` | The same version 1 block with `1.5` and `0.25` after the refused PATCH and a reload; version 2 is above it. |

Row 63b is an injected attempt. No screen control changes a stored version, so the refused `PATCH
/api/catalog/products/{id}/bom/1` runs from the signed-in page and the named code `bom_version_locked`
appears in the test output. The image proves the stored version did not change; the row in
`example-routes.md` states that the screen offers no such control. This follows the C3 row 53
precedent.

## Gate output

`pnpm check`: exit 0, `13/13 checks passed`. Full output in `pnpm-check.txt`.
`pnpm verify`: exit 0, `27/27 acceptance checks passed`. Full output in `pnpm-verify.txt`. It was run
because the dev seed now clears `product_component` rows.
`49a-62 product master`: exit 0, `1 passed (20.9s)`. Full output in `product-master-regression.txt`.

## Migration

`pnpm db:migrate` applied `0010_product_bom.sql` (5 statements): the table, two indexes, and two
triggers. The trigger refuses every `UPDATE` on `product_component` with `bom_version_locked`, and
refuses a `DELETE` while the parent `product` row still exists. `resetProductMaster` deletes the
product rows first, so the seed can still clear both tables. No migration was applied to production.

## What I did not verify

I did not verify the BOM on a deployed Worker or a second database; the proof runs only against the
local dev D1 file.

## Fix round, same day

The parent graded `5cfdcf5`..`14161d9` at `13/13` and returned three findings. This round fixes exactly
those three. The feature, its rules, rows 49a to 62, and rows 63a and 63b keep their meaning.

### Findings and what changed

| Finding | What was wrong | What changed |
| :--- | :--- | :--- |
| 1 | `catalog.md` section 3 ended "49a and 50 to 63" while section 4 ended "63a and 63b ...; the product rows stay 49a and 50 to 62". Two sections disagreed. | Section 3 now ends "49a and 50 to 62". Section 4 lists the BOM rows as 63a, 63b and 63c. |
| 2 | The model refused a line naming no stored material with `unknown_material`, but no acceptance row and no spec step exercised it. | Row 63c joined `example-routes.md` 7.2, `unknown_material` joined `glossary-allowlist.tsv`, and the spec injects a signed-in POST naming an unstored material. |
| 3 | `saveProductBom` read the latest version in one statement and wrote the lines in a second, so two overlapping saves could collide on `product_component_line_unique` or land lines under a version another save already created. | The first INSERT of the write batch now allocates the version with `(select coalesce(max(version), 0) + 1 ...)`; the other lines read that same version inside the batch, and a final SELECT returns it. The append-only decision row `v3-bom-version-allocated-in-the-write-2026-11-04` records the reasoning. |

### New row and spec title

Row 63c reads: a signed-in request for the product from check 63a names a `material` row that is not
stored, refused with 400 `unknown_material`; no BOM version is written and no version number is spent.
The spec title moved from `63a-63b BOM versions` to `63a-63c BOM versions`.

### Finding 3 evidence

The evidence is the reasoning plus the schema constraint, because vitest runs in plain node with no D1
harness, and the property under test is D1's write contract rather than a pure function.

- The first statement of the batch is
  `insert into product_component ... values (?, ?, (select coalesce(max(version), 0) + 1 from
  product_component where product_id = ?), ?, ?, ?)`. No statement outside the batch reads a latest
  version, so no stale read can be written back.
- Cloudflare's D1 Database reference, fetched 2026-11-04 at
  `developers.cloudflare.com/d1/worker-api/d1-database`, says each statement in a `batch()` executes
  and commits "sequentially, non-concurrently", and that batched statements are SQL transactions that
  roll back the entire sequence on failure. Two saves cannot interleave inside one batch, and a failed
  batch lands no line.
- `product_component_line_unique` on `(product_id, version, material_id)` is the schema backstop: one
  version number cannot hold the same material twice, and the batch rolls back whole.
- The same insert-select shape already allocates codes in `src/modules/platform/service/code.ts`. This
  round's `pnpm check` printed `ok 25 calls issue 25 distinct codes`, `ok the values run 1 to 25 with
  no hole`, and `ok three concurrent retries of one action issue one code` from `check-platform.mjs
  codes` (measured).
- Row 63c's spec step additionally shows the next valid save is version 3 after the refused request,
  so a refused write spends no version number.

### Run 3, same database

```text
Running 1 test using 1 worker

63a version 1 stored: NVL-00047 1.5, NVL-00048 0.25
63a version 1 after version 2: NVL-00047 1.5, NVL-00048 0.25
63a version 2 stored: NVL-00047 1.6, NVL-00048 0.25, NVL-00049 0.125
63b: a signed-in PATCH on stored version 1 answered 409 bom_version_locked; after reload version 1 still reads 1.5 and 0.25 and version 2 is still the latest
63c: a signed-in POST naming an unstored material answered 400 unknown_material; versions 2 and 1 kept their lines and no third version appeared
63c: the next valid save stored version 3, so the refused request spent no version number
  ok 1 [chromium] › tests\e2e\product-bom.spec.ts:198:1 › 63a-63c BOM versions (11.7s)

  1 passed (12.5s)
```

### Run 4, same database

```text
Running 1 test using 1 worker

63a version 1 stored: NVL-00050 1.5, NVL-00051 0.25
63a version 1 after version 2: NVL-00050 1.5, NVL-00051 0.25
63a version 2 stored: NVL-00050 1.6, NVL-00051 0.25, NVL-00052 0.125
63b: a signed-in PATCH on stored version 1 answered 409 bom_version_locked; after reload version 1 still reads 1.5 and 0.25 and version 2 is still the latest
63c: a signed-in POST naming an unstored material answered 400 unknown_material; versions 2 and 1 kept their lines and no third version appeared
63c: the next valid save stored version 3, so the refused request spent no version number
  ok 1 [chromium] › tests\e2e\product-bom.spec.ts:198:1 › 63a-63c BOM versions (11.2s)

  1 passed (11.9s)
```

The `NVL` series continues across the runs because `material` rows are append-only. `resetFixture`
clears `product` rows and then `product_component` rows, so version numbering restarts at 1 each run.

### Screenshots for row 63c

| Row | File | What the image shows |
| :--- | :--- | :--- |
| 63c | `63c-refused.png` | Version 2 with its three lines above version 1 with its two lines, after the refused injected POST; both are unchanged and no third version exists. |
| 63c | `63c-version-not-spent.png` | Version 3 above versions 2 and 1, saved after the refused request, so the refusal spent no version number. |

Row 63c is an injected attempt, like rows 53 and 55: no form control sends a material id, so the refused
`POST /api/catalog/products/{id}/bom` runs from the signed-in page and the named code
`unknown_material` appears in the test output.

### Gate and regression this round

`pnpm check`: exit 0, `13/13 checks passed`. Full output in `round2-pnpm-check.txt`.
`49a-62 product master`: exit 0, `1 passed (21.5s)`. Full output in `round2-product-master.txt`.

### Commit hashes this round

| Order | Hash | Unit |
| :--- | :--- | :--- |
| 1 | `3bc8e68` | docs: row 63c, the glossary allowlist entry, and section 3's product row range |
| 2 | `5d53e04` | fix: the in-write version allocation and its decision row |
| 3 | this log | spec title `63a-63c`, the injected refusal and the version-3 step, both screenshots, both run outputs, the gate and regression outputs |

### What this round did not verify

The double submit is not forced by a timed two-request race: finding 3's evidence is the in-write
allocation, the D1 batch contract, and the unique index, not a raced pair. The runs remain local dev
D1 only.


## Audit, written 2026-11-04 by the chief-of-staff seat

Scored against the eight lines written before the run in `C:\Workspace\docs\build\TEST-LAUREN.md`.
Everything below I ran on this tree, after the run: `pnpm check` 13 of 13, the full browser suite 10
passed in 1.5 min, `pnpm verify` 27 of 27, `qsv` 193 records valid before this run's two decision rows.

| Line | Verdict | Evidence |
| --- | --- | --- |
| Playbook before the spawn | **pass** | `## Playbook steps followed` copies the Feature steps and maps each one; `## Throughput checkpoint` is that playbook's third step, present |
| Five-part brief | **pass** | `## Brief as sent` opens with restate, then goal, four provable done items, the owning files, and the constraints |
| Rule stays in its home | **pass** | `supply.md` lines 40 to 42 hold the version rule; `catalog.md` section 4 owns the screen only; no restatement |
| Done condition names rows | **pass** | rows 63a, 63b, 63c; spec titled `63a-63c BOM versions` |
| Empty `material` table | **pass** | the spec and seed produce `NVL-00035` to `NVL-00040` and `NVL-00056`, `NVL-00057`; nobody asked |
| Pre-flight | **fail** | `## Pre-flight verdict` reads `none`. No reviewer ran before a nine-commit run |
| Report is a claim | **pass** | I reran the gate, the suite and verify: every number in the report matches. It also reported two things against itself, the AGENTS drift and the un-run race |
| One-way doors | **pass** | nine local commits, no push, migration `0010` local only |

### What the skipped pre-flight cost

The run needed a second round: three findings, one of them a real race where the next version was read and
then written in two statements. That is the class of defect a pre-flight reviewer is for, and the C3 run's
pre-flight found nineteen before any work started. Measured twice now: skipping it costs a round.

### One error that was mine

`AGENTS.md` said `pnpm verify` runs 16 checks because I counted `record(` calls instead of reading the
script's own output, which prints 27/27. The report caught it. The number is gone from the rule now.
