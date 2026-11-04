# Bao Bi Van Phat v3

A new build. v2 is business evidence only. Docs precede code: a module does not exist until its doc exists.
Remote: GitHub `HoangHuy-cgv/baobivanphat-v3`, branch `main`, private.
Operator brief and authority are in the workspace `AGENTS.md`; this file adds the v3 rules.

## Read first

| Before you | Read |
| :--- | :--- |
| change a business rule | the owning file in `docs/business/` |
| touch order state, quantity, delivery | [`flow.md`](docs/business/flow.md) |
| touch buying, stock, print, the floor | [`supply.md`](docs/business/supply.md) |
| touch an amount, wallet, payable, VAT | [`money.md`](docs/business/money.md) |
| touch a role, permission, screen | [`roles.md`](docs/business/roles.md) |
| touch a code, a sequence, or the change log | [`platform.md`](docs/business/platform.md) |
| touch a pouch style, seal, closure, feature | [`pouch-matrix.md`](docs/business/pouch-matrix.md) |
| name anything | [`glossary.md`](docs/business/glossary.md) |
| design a module or a state | [`glossary.md §17`](docs/business/glossary.md#17-erpnext-alignment) and the ERPNext page it names |
| add a module, table, import, writer | [`POLICY.md`](docs/POLICY.md) |
| change or explain a past rule | [`decisions.tsv`](docs/decisions.tsv); the archive only answers why |
| start a feature | [`FEATURES.md`](docs/FEATURES.md) |
| prove a change is done | [`example-routes.md §7`](docs/business/example-routes.md#7-side-flow-acceptance) and the worked examples |
| run a platform command | [`tech/stack.md`](docs/tech/stack.md) |

One rule, one home. Every other mention is a link. If two files disagree, stop and ask; do not pick one.

## Do

1. Read the owning file before changing a rule. Change the rule there first.
2. Add a row to `docs/decisions.tsv` for every rule change. Supersede, never edit history.
3. Add a numbered step or a `Must reject` row in the same change. A rule with neither is unverified.
4. Keep code identifiers English and UI labels Vietnamese. One code, one label.
5. Follow [`POLICY.md §3`](docs/POLICY.md#3-rules) for every module. It is not repeated here; add its
   check when the first module lands.
6. Use the installed vendor skill for the layer you touch. If none is installed, read the official URL in
   [`tech/stack.md`](docs/tech/stack.md).
7. Prove with a number, a state change, or a refusal. A screen that opens is not proof.
8. Run the checks below before saying a change is done, at the level the section below assigns to you.

## Working efficiently

This repo is 59 code files and 4,501 lines. Discovery is cheap; repeating work is not. Measured on
2026-11-03: the full gate takes 10.6 s and the whole browser suite 30 s.

- Search with ripgrep. There is no code index and no semantic search tool, and adding one needs a decision
  row. A codebase graph was measured at 6 s to build and 24 to 38 ms per query, and it is still not adopted,
  because the time goes elsewhere.
- Answer a structural question by reading the file or grepping for the symbol. A graph tool is used only when
  reading would cost more than a few files, which at this size is rare.
- Run the spec for the file you touched, not the whole suite:
  `pnpm exec playwright test tests/e2e/<name>.spec.ts`. The full suite belongs to the reviewer.
- List the declarations of a file over 200 lines before reading it whole.
- A brief names the rule, its owner, and the guard. The owner is where the rule lives, not where to
  edit; the brief shape is owned by the workspace `LAUREN-MODE.md` section 4. Measured: 735 read, grep
  and glob calls across 22 workers, many of them looking for a rule a brief could have named. Do not let
  a worker run a check the reviewer already ran on the same tree.
- The worker runs the narrowest check that can fail. The reviewer runs `pnpm check` and the full suite. Neither
  runs everything twice.
- A report is the diff, the command output, and what was not proven; the shape is owned by the workspace
  `LAUREN-MODE.md` section 5. No plan block, no principle list section, no process narrative; name the
  principle that changed a decision in one clause, as `poteto-mode/SKILL.md` requires. Measured 2026-11-03:
  22 workers produced 204,000 characters of prose, and the reviewer read the diff instead.
- Batch decisions. One worker takes three to five rule changes that share a home, not one worker per rule.
  Measured: doc-only workers spent 31 to 118 turns each for one or two rules.
- Never two writers on the same files. A collision costs more than any of this: one build had to be reverted
  in full.
- Route before delegating. One file and no behaviour change is a plain agent. Two or more files, new
  behaviour, or three or more independent proofs is a pstack agent with its full contract. The routing table
  lives in `C:\Workspace\docs\usage\LAUREN-MODE.md` section 3 and is not restated here.

## Don't

- Invent a business rule, label, field, status, pouch style, or route.
- Restate a rule in a second file.
- Run, import, or vendor ERPNext or Odoo code; see [`POLICY.md §0`](docs/POLICY.md#0-what-v3-is).
- Edit or delete a `decisions.tsv` row; move the old row to the archive and add the new one.
- Read `decisions-archive.tsv` as input.
- Merge, push, or deploy without an explicit instruction.
- Edit a **vendor** skill under `.opencode/skills/`; update it from the upstream pin. A project-owned skill
  lives in the same tree, is named without a vendor prefix, and is authored and reviewed here.
- Ask the operator what a doc, a vendor skill, or a test can answer.
- Claim a code check is green before the check exists.

## Verify

```
vale --glob='*.md' .
lychee .
qsv validate docs/decisions.tsv docs/decisions.schema.json
qsv dedup -s decision -D %TEMP%\decisions-dupes.tsv docs/decisions.tsv
qsv count %TEMP%\decisions-dupes.tsv
```

The last command must print `0`. The tools are pinned; binaries live in `C:\Workspace\tools\{vale,lychee,qsv}`.

`pnpm check` runs the code checks first, then the four document commands above, and prints every command it ran
with its real exit code. `pnpm verify` drives a running `pnpm dev` over HTTP for the acceptance rows.

A fresh clone: copy `.dev.vars.example` to `.dev.vars` and fill `BETTER_AUTH_SECRET` and `DEV_SEED_KEY`,
then `pnpm install`, then `pnpm dev`, then `pnpm db:migrate` in a second terminal to apply
`drizzle/*.sql` to the local D1 database, then `pnpm verify`. `pnpm test:e2e` needs one more step,
`pnpm exec playwright install chromium`, and a running `pnpm dev`.

| Check | Proves | Command |
| :--- | :--- | :--- |
| Binding types | the Worker declarations `tsc` needs exist, and they are not committed | `pnpm exec cf workers types` |
| TypeScript | every module, route, and view type-checks | `pnpm exec tsc --noEmit` |
| Import boundary | no deep import, every `depends` declared, no cycle | `node scripts/check-boundaries.mjs` |
| Permission matrix | [roles.md §2](docs/business/roles.md#2-matrix) and the code table agree row for row | `node scripts/check-matrix.mjs` |
| Glossary coverage | every identifier written in backticks in `docs/business` has a glossary row or an allowlist reason | `node scripts/check-glossary.mjs` |
| Unit tests | lockout count, matrix verdicts, code format, and change-log entry | `pnpm exec vitest run` |
| Code sequences | [platform.md §1](docs/business/platform.md#1-codes): unique, gapless, retry-safe, monthly reset, append-only | `node scripts/check-platform.mjs codes` |
| Change log | [platform.md §2](docs/business/platform.md#2-change-log): one row per human edit, none without an actor, append-only | `node scripts/check-platform.mjs change-log` |
| Browser acceptance | a numbered row in [example-routes.md §7](docs/business/example-routes.md#7-side-flow-acceptance) renders and refuses in the page | `pnpm test:e2e`, with `pnpm dev` running |

| Tool | Proves | Version |
| :--- | :--- | :--- |
| Vale | banned wording and obsolete v2 identifiers | 3.26.0 |
| lychee | every cross-file link and anchor resolves | 0.24.2 |
| qsv | decision schema and duplicate ids | 27.0.1 |

A cross-file reference is a real link: `[supply.md §5.3](business/supply.md#53-material-need)`. Plain text is
not checkable, so it is not allowed. `docs/migration/**` and `glossary.md` are exempt from Vale, because they
must name what is banned.

Code checks run through `pnpm check`; they are listed in the table above. A new rule adds its check in the same
change, or the row stays in [`BACKLOG.md`](docs/BACKLOG.md#1-agent-work-no-operator-answer).

`.github/workflows/check.yml` runs the same gates on GitHub: job `check` runs `pnpm check` with the tools pinned in
`.mise.toml`, and job `browser` runs `pnpm test:e2e` against a dev server. The browser job reads two repository
secrets, `BETTER_AUTH_SECRET` and `DEV_SEED_KEY`; without them it fails on purpose. A pull request adds a `preview`
job that builds and runs `cf deploy --dry-run`. A push to `main` adds `deploy`, which needs both gates and ships
`cf deploy --prebuilt --mode production` with the `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and
`BETTER_AUTH_SECRET` secrets. Nobody deploys by hand.

## Coverage

A rule that appears in neither a worked example nor a `Must reject` cell is **unverified**. When a rule is
added, the same change adds a numbered step that exercises it or a refusal the build must produce. The rows
are tracked in [`example-routes.md §7`](docs/business/example-routes.md#7-side-flow-acceptance); a row counts only once it
points at a step or a refusal. Each row becomes one test when its module lands; until then the row is the test.

## ERPNext baseline

Before designing a module, read the ERPNext doctype and flow it maps to in
[`glossary.md §17`](docs/business/glossary.md#17-erpnext-alignment), then the official page at
<https://docs.frappe.io/erpnext/>. Borrow the shape, not the code;
[`POLICY.md §0`](docs/POLICY.md#0-what-v3-is) owns that boundary. One field more than the factory needs is a
defect. If no equivalent exists, add a decision row that says why v3 differs.

## Open items

[`BACKLOG.md §1`](docs/BACKLOG.md#1-agent-work-no-operator-answer) owns them. A module starts only when its
blocking item is closed.
