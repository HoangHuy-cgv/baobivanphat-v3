# Bao Bi Van Phat v3

Docs precede code: a module does not exist until its doc exists. v2 is evidence only.
Agent behaviour is owned by the workspace `AGENTS.md`; this file holds the v3 rules.

## Where a rule lives

The table of homes is [`POLICY.md §4`](docs/POLICY.md#4-where-a-rule-lives). A business rule is one
numbered section of one file in `docs/business`, with a row in [`decisions.tsv`](docs/decisions.tsv):
grep the term, open that heading, read that section. A feature starts at its row in
[`FEATURES.md`](docs/FEATURES.md). A micro task that changes no rule and no name reads none of them.

If two sections disagree, stop and ask; do not pick one.

## Do

1. Change the rule in its owning file first, then the code.
2. Every rule change adds a [`decisions.tsv`](docs/decisions.tsv) row. Supersede, never edit history.
3. A rule with neither a numbered step nor a `Must reject` row is unverified. Add one in the same change.
4. Identifiers English, UI labels Vietnamese. One code, one label.
5. Follow [`POLICY.md §3`](docs/POLICY.md#3-rules) for every module.
6. Prove with a number, a state change, or a refusal. A screen that opens is not proof.

## Don't

- Invent a business rule, label, field, status, pouch style, or route.
- Restate a rule in a second file. If two files disagree, stop and ask.
- Run, import, or vendor ERPNext or Odoo code; [`POLICY.md §0`](docs/POLICY.md#0-what-v3-is) owns that boundary.
- Edit or delete a [`decisions.tsv`](docs/decisions.tsv) row, or read `decisions-archive.tsv` as input.
- Add a code index, graph, or semantic search; [`v3-no-code-index-2026-11-03`](docs/decisions.tsv) says why.
- Edit a vendor skill under `.opencode/skills/`; update it from the pin. A project-owned skill lives in the
  same tree and is authored here.

## Verify

`pnpm check` runs every code check, then vale, lychee and the two qsv commands, and prints each command with
its real exit code. `pnpm verify` drives the access rows over HTTP against `pnpm dev`: sign-in, lockout, unlock and the matrix. It
prints its own count; do not copy that number into a rule, because it changes. It does not cover products,
partners or materials. When the seed changes, run it too: the seed is that script's cast.
`pnpm test:e2e` needs `pnpm dev` plus a one-time `pnpm exec playwright install chromium`. Run the spec for
the file you touched, not the whole suite.

| What it proves | Command |
| :--- | :--- |
| Worker binding types, then every type | `pnpm exec cf workers types` and `pnpm exec tsc --noEmit` |
| No deep import, every `depends` declared, no cycle | `node scripts/check-boundaries.mjs` |
| [roles.md §2](docs/business/roles.md#2-matrix) and the code table agree | `node scripts/check-matrix.mjs` |
| Every backticked identifier in `docs/business` has a glossary row | `node scripts/check-glossary.mjs` |
| Lockout, matrix verdicts, code format, change log | `pnpm exec vitest run` |
| [platform.md §1](docs/business/platform.md#1-codes) and §2: codes and change log | `node scripts/check-platform.mjs codes`, then `change-log` |
| A numbered row in [example-routes.md §7](docs/business/example-routes.md#7-side-flow-acceptance) | `pnpm test:e2e` |

Fresh clone: run `mise install` for vale, lychee and qsv (the gate hardcodes `C:\Workspace\tools`), copy
`.dev.vars.example` to `.dev.vars` and fill `BETTER_AUTH_SECRET` and `DEV_SEED_KEY`, then `pnpm install`,
`pnpm dev`, and `pnpm db:migrate` in a second terminal, then `pnpm verify`.

A cross-file reference is a real link, never plain text. `docs/migration/**` and `glossary.md` are exempt from
vale because they must name what is banned.

CI runs the same gate on GitHub. A push to `main` deploys; never deploy by hand.

## Coverage

A rule that appears in neither a worked example nor a `Must reject` cell is unverified. The rows live in
[`example-routes.md §7`](docs/business/example-routes.md#7-side-flow-acceptance). **A row is proven only by a
spec whose title names its number**, as `23`, `28-32`, `47` and `48` already do. That makes coverage a grep, not
an eyeball. An acceptance row never asserts a literal code, only the series shape (`SP-\d{5}`, not `SP-00001`),
so the row can run twice on one database. A browser row is proven signed in as a **seeded employee who holds
the action**; `SEED_EMPLOYEES` is the cast, and an action whose only role is not seeded cannot be proven at all.

## ERPNext baseline

Before a module's first migration, read the doctype that [`glossary.md §17`](docs/business/glossary.md#17-erpnext-alignment)
names. Borrow the shape, not the code. One field more than the factory needs is a defect. A screen on a landed
module needs no ERPNext read.

## Open items

[`BACKLOG.md`](docs/BACKLOG.md) §1 and §3 own them. A module starts only when its blocking item is closed.
