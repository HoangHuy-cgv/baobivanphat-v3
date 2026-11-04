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
- A row in example-routes section 7 is proven only by a spec whose title names its number: 23, 28-32, 35-37, 47, 48, 49a-62, 63a-63c.
- `pnpm verify` drives the access checks only. It prints its own count; do not copy that number into a rule.
- Two writers on one file costs a full revert. One writer per file, always.

## 3. State, measured 2026-11-04

Modules: `access`, `platform`, `catalog`. Catalog holds `partner`, `material`, `product`, and
`product_component` (the BOM). `sales`, `purchase`, `production`, `inventory`, `delivery`, `money`, `print`
have no tables yet.

- Migrations `0000` to `0010` on disk. `0007` to `0010` add the product master, its refusal rules, and the
  BOM; none of them is applied to production, which holds `0000` to `0006`.
- `pnpm check`: 13 of 13. `pnpm verify`: 27 of 27. Full browser suite: 10 specs, 1.5 min, all green.
- `decisions.tsv`: 195 rows. Workspace docs gate: 3 of 3.
- Screens that exist: sign in, change password, home, catalog with partner and material master, product
  master (rows 49a to 62), BOM versions inside the product row (rows 63a to 63c), the refusal page, and the
  Director unlock control.
- C3 and C4 are closed. Their run logs and audits sit in `.opencode/runs/2026-11-04-c3-phase-2/` and
  `2026-11-04-c4-bom/`.

## 4. Next task: review the app and show it

Read-only review, then a walkthrough. No code and no rule changes in this turn.

1. Measure the state yourself: `pnpm check`, `pnpm verify`, `pnpm test:e2e`, `qsv count docs/decisions.tsv`,
   and the migration list. Do not repeat the numbers above from memory.
2. List every open item in `docs/BACKLOG.md`, `docs/FEATURES.md`, and `04-ap-dung.md` section 3, each with
   one owner: the operator, or the agent.
3. For the screens that exist, sign in with the seeded employee who holds the action, open each screen in
   the in-app browser, and show the operator the picture, not a description. The seed holds five: warehouse,
   accountant, director, sales, workshop manager.
4. A business-rule question goes to the operator as a numbered list, each with a recommended default. A
   technical choice is the agent's to decide.

## 5. Open, with who decides

| Item | Who |
| :--- | :--- |
| C7, the print tool master and its last known place | agent |
| Seven laws in `04-ap-dung.md` section 3: unslop, technical-writing, no-comments, throughput checkpoint, maintain cadence, refusing scope, no skill lists in prompts | agent |
| B5, move v2 data | operator grants v2 read access |
| M1, the `unit` column and the monthly settlement | agent, blocked until money and inventory have their first migration |
| Apply migrations `0007` to `0010` to production | operator, one-way door |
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
