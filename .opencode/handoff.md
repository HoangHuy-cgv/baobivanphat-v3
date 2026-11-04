# Handoff: paste this into a fresh session

Repo: `C:\Workspace\repos\work\baobivanphat-v3`, branch `main`. Workspace contract: `C:\Workspace`.
Written 2026-11-04. Every number here was measured today, not remembered.

## 1. The role

Lauren mode: chief of staff for the operator. Switch to the `lauren` primary agent with Tab; its prompt
points at `C:\Workspace\docs\usage\LAUREN-MODE.md`, which is the contract.
Read it first, then the workspace `AGENTS.md` (it loads through `instructions` in
`~/.config/opencode/opencode.json`), then the repo `AGENTS.md`, `docs/BACKLOG.md`, `docs/decisions.tsv`.

1. Classify before routing. Two dimensions, table in `LAUREN-MODE.md` section 3.
2. Write the brief: goal, done check, proof, what you already know, real constraints. Restate first.
3. Grade with the command output you ran, the diff, and one sentence naming what was not verified.
4. Do not do the worker's job. Compose the brief, then judge.

## 2. What was encoded today, so it does not have to be re-learned

- A done check names the artifact, the rows that prove it, and the actor who can do it. "The rows that need a
  screen" is refused: two readings. Row `v3-done-check-names-rows-and-actor-2026-11-04`.
- A browser row is proven signed in as a seeded employee who holds the action. `SEED_EMPLOYEES` is the cast.
- A green gate proves syntax, not that the task can be done. Before a run longer than one turn, one
  fresh-context reviewer reads the brief against the repo and names what would block it. Two reviewers did
  that today and found 19 issues that `pnpm check` could never catch.
- A row in example-routes section 7 is proven only by a spec whose title names its number, as 23, 28-32, 47 and 48 do.
- `pnpm verify` drives the 16 access checks only. It does not cover products, partners, or materials.
- Two writers on one file costs a full revert. One writer per file, always.

## 3. State, measured 2026-11-04

Modules: `access`, `platform`, `catalog`. Catalog holds `partner`, `material`, and `product`.
`sales`, `purchase`, `production`, `inventory`, `delivery`, `money`, `print` have no tables yet.

- Migrations `0000` to `0009` on disk; `0007` to `0009` add the product master and are **not** applied to
  production. Production holds `0000` to `0006`.
- `pnpm check`: 13 of 13, including vale, lychee, and `decisions.tsv` at 191 rows.
- Browser suite: 8 specs. Last green run 2026-11-04 over 54 s.
- Workspace docs gate: `powershell -NoProfile -File C:\Workspace\scripts\check-docs.ps1`, 3 of 3 steps
  (vale, lychee, playbook names).
- C3 phase 1: product master with 28 refusal codes, `SP-######` codes, change log, 36 unit tests. Committed.

## 4. Next task: C3 phase 2, the product screen

The row is in `docs/BACKLOG.md` section 1. Read it; it names rows 49a and 50 to 62 and the spec title.

Both prerequisites are part of the work, not optional:

1. Add a **workshop manager** to `SEED_EMPLOYEES`. The seed holds four roles today: warehouse, accountant,
   director, sales. Only the workshop manager may create a product, so without this every create returns 403.
2. Write `catalog.md §3` for the product screen, because docs precede code.

Then: the screen lists, creates, and edits a product, shows the derived `lanes` and accessory steps, and
renders every refusal code as the partner screen renders its own. `product` spec columns never appear twice.

## 5. Open, with who decides

| Item | Who |
| :--- | :--- |
| C3 phase 2, the product screen | agent |
| Seven laws in `04-ap-dung.md` section 3: unslop, technical-writing, no-comments, throughput checkpoint, maintain cadence, refusing scope, no skill lists in prompts | agent |
| B5, move v2 data | operator grants v2 read access |
| M1, the `unit` column | agent, blocked until money and inventory have their first migration |
| CI for `C:\Workspace` | operator |

## 6. Where to look

- Rules and method: `C:\Workspace\docs\usage\LAUREN-MODE.md`, study pack in `C:\Workspace\docs\research\lauren-tan-study/` (`01` thinking, `02` pstack, `03` sources, `04` which law is applied, which diverges, which is missing).
- Business rules: `docs/business/`, one rule one home. Read the section, not the file.
- History: `docs/decisions.tsv`; the archive only answers why.
- Machine and gates: `C:\Workspace\docs\build\ARCHITECTURE.md`.

## 7. Do not

- Push, deploy, or merge without an instruction. A push to `main` deploys, and migrations are not in CI.
- Apply `0007` to `0009` to production without an instruction.
- Accept a claim without running the command yourself.
- Add a document. Delete, or add one line to the file that owns the rule.
