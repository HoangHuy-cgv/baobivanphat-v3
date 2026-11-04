# Bao Bi Van Phat v3

Docs precede code: a module does not exist until its doc exists. v2 is evidence only.
Agent behaviour is owned by the workspace `AGENTS.md`; this file holds the v3 rules.

## Read first

| Before you | Read |
| :--- | :--- |
| change a business rule | the owning file in `docs/business/` |
| touch order state, quantity, delivery | [`flow.md`](docs/business/flow.md) |
| touch buying, stock, print, or the floor | [`supply.md`](docs/business/supply.md) |
| touch an amount, wallet, payable, VAT | [`money.md`](docs/business/money.md) |
| touch a role, permission, screen | [`roles.md`](docs/business/roles.md) |
| touch a code, a sequence, or the change log | [`platform.md`](docs/business/platform.md) |
| touch a pouch style, seal, closure, feature | [`pouch-matrix.md`](docs/business/pouch-matrix.md) |
| name anything | [`glossary.md`](docs/business/glossary.md) |
| design a module or a state | [`glossary.md §17`](docs/business/glossary.md#17-erpnext-alignment) and the ERPNext page it names |
| add a module, table, import, or writer | [`POLICY.md`](docs/POLICY.md) |
| change or explain a past rule | [`decisions.tsv`](docs/decisions.tsv); the archive only answers why |
| start a feature | [`FEATURES.md`](docs/FEATURES.md) |
| prove a change is done | [`example-routes.md §7`](docs/business/example-routes.md#7-side-flow-acceptance) |
| run a platform command | [`tech/stack.md`](docs/tech/stack.md) |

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
its real exit code. `pnpm verify` drives a running `pnpm dev` over HTTP for the acceptance rows.
`pnpm test:e2e` needs `pnpm dev` plus a one-time `pnpm exec playwright install chromium`.

| What it proves | Command |
| :--- | :--- |
| Worker binding types, then every type | `pnpm exec cf workers types` and `pnpm exec tsc --noEmit` |
| No deep import, every `depends` declared, no cycle | `node scripts/check-boundaries.mjs` |
| [roles.md §2](docs/business/roles.md#2-matrix) and the code table agree | `node scripts/check-matrix.mjs` |
| Every backticked identifier in `docs/business` has a glossary row | `node scripts/check-glossary.mjs` |
| Lockout, matrix verdicts, code format, change log | `pnpm exec vitest run` |
| [platform.md §1](docs/business/platform.md#1-codes) and §2: codes and change log | `node scripts/check-platform.mjs codes`, then `change-log` |
| A numbered row in [example-routes.md §7](docs/business/example-routes.md#7-side-flow-acceptance) | `pnpm test:e2e` |

Fresh clone: copy `.dev.vars.example` to `.dev.vars` and fill `BETTER_AUTH_SECRET` and `DEV_SEED_KEY`, then
`pnpm install`, `pnpm dev`, and `pnpm db:migrate` in a second terminal, then `pnpm verify`.

A cross-file reference is a real link, never plain text. `docs/migration/**` and `glossary.md` are exempt from
vale because they must name what is banned.

CI runs the same gate on GitHub. A push to `main` deploys; never deploy by hand.

## Coverage

A rule that appears in neither a worked example nor a `Must reject` cell is unverified. The rows live in
[`example-routes.md §7`](docs/business/example-routes.md#7-side-flow-acceptance), and a row counts only once it
points at a step or a refusal.

## ERPNext baseline

Read the doctype in [`glossary.md §17`](docs/business/glossary.md#17-erpnext-alignment) and the official page
at <https://docs.frappe.io/erpnext/> before designing a module. Borrow the shape, not the code. One field more
than the factory needs is a defect.

## Open items

[`BACKLOG.md §1`](docs/BACKLOG.md#1-agent-work-no-operator-answer) owns them. A module starts only when its
blocking item is closed.
