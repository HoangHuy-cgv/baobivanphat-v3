# Handoff: paste this into a fresh session

Repo: `C:\Workspace\repos\work\baobivanphat-v3`, branch `main`. Written 2026-11-04. Every number below was
measured, not remembered.

## 1. The role

You are Lauren mode: chief of staff for the operator. The contract is
`C:\Workspace\docs\usage\LAUREN-MODE.md`. Read it first, then the workspace `AGENTS.md`, then the repo
`AGENTS.md`, `docs/BACKLOG.md`, and `docs/decisions.tsv`.

1. Classify the work before choosing a route.
2. Write a brief: goal, done when, see what, plus the real constraints. Briefs to workers are English;
   reports to the operator are Vietnamese, conclusion first, one screen.
3. Grade with three things only: the command output you ran yourself, the diff, and one sentence naming
   what was not verified. Never grade from a worker's self-report. The rule is owned by the workspace
   `LAUREN-MODE.md` section 5 and is not restated here. The rule is owned by the workspace
   `LAUREN-MODE.md` section 5 and is not restated here.
4. Do not do the worker's job. Compose the brief, then judge the result.

The operator decides business rules. The agent decides technical detail. Do not ask what a doc, a vendor
skill, or a test can answer.

## 2. Routing rule, two dimensions

From `LAUREN-MODE.md` section 3, tightened 2026-11-03:

| Dimension | Threshold | Route |
| :--- | :--- | :--- |
| Independent proofs | 1 | plain agent, no pstack |
| | 3 to 5 | one pstack run with its full contract |
| | over 5 | split into phases |
| Files or behaviour | 1 file, no behaviour change | plain agent |
| | 2+ behaviour-bearing files, or new behaviour | pstack |

Measured: a test-only change routed to a plain agent took 11 turns and 467 characters of prose. The same
kind of edit routed to pstack took 31 to 118 turns and about 9,300 characters.

## 3. Working habits that were measured

- The reviewer runs `pnpm check` and the full browser suite. The worker runs only the spec it touched and
  never the gate. Measured before this rule: 143 gate runs across 22 workers, 6.5 per task.
- Name the rule, its owner, and the guard in a brief, not the edit route: name where the rule lives, never
  which file to change or in what order. Measured: 735 read, grep and glob calls across 22 workers, many of
  them looking for a rule a brief could have named.
- Never two writers on the same files. One collision cost a full revert.
- Settle an architecture question with the operator before building. Building first and reverting cost 179
  turns.
- A git push to `main` deploys. Commit locally as often as you like; push only on an order.

## 4. State of the build

Modules that exist: `access`, `platform`, `catalog`. `sales`, `purchase`, `production`, `inventory`,
`delivery`, `money`, and `print` have no screens yet.

Built and proven:

- Sign-in with a five-attempt lockout, forced password change, Director unlock from the catalog screen.
- A refusal screen for a role that opens a screen it does not own. The data route still answers 403.
- Document codes: one `code_allocation` table, `PREFIX-NNNNN` for masters, `PREFIX-YYMM-NNN` for documents,
  retry-safe, monthly boundary at 00:00 Vietnam time, append-only with triggers.
- Change log: one row per changed field, human edits only, append-only.
- Catalog: one `partner` record with the customer role, the supplier role, or both, sharing identity and
  keeping role fields separate. Per-role payment mode, authority per field, receivables and payables never
  net. Creating needs the action for every role in the request, so a both-role partner is built in two
  steps. `material` is separate and is the item a purchase line buys.
- Every screen string is labelled in Vietnamese, and no two codes share a label.

Gates: `pnpm check` runs 11 steps including glossary coverage, code sequences and change log; the browser
suite has 8 cases; `pnpm verify` covers 27 acceptance checks.

## 5. Production state, measured 2026-11-04

- D1 `baobivanphat-v3`, id `54cacc79-0358-4364-9e1e-b4cadcfa0be0`, holds migrations `0000` to `0006`.
- Tables: `account`, `change_log`, `code_allocation`, `employee`, `material`, `partner`, `session`,
  `sign_in_attempt`, `user`, `verification`.
- Rows: 27 employees, 27 users, 27 accounts, 0 partner, 0 material, 0 code allocation, 0 change log.
- The app at `app.vanphat.io.vn` deploys from `main` through GitHub Actions after both gates pass.

## 6. Decisions in force

- One partner record with roles. Code prefix `DT` replaced `KH` and `NCC`. Evidence: SAP S/4HANA, Dynamics
  365 and Odoo keep one party with roles; ERPNext deliberately does not.
- Payment vocabulary is `prepaid` and `postpaid` for both directions, stored per role. Prepaid means paid
  before receipt, as a deposit or at the moment of receipt. Postpaid means goods first, payment later. A
  silk supplier is always postpaid. The one-way rule applies to the customer role only.
- The blowing machine is an accounting unit with its own revenue, cost, stock and cash, no legal identity,
  no bank account, with Vạn Phát acting as treasurer. Every stock movement, voucher and document carries one
  `unit`. A cost center cannot carry this; audited in `docs/tech/erpnext-cost-center-2026-11-03.md`.
- One settlement document per month splits the unit result in two equal halves to Vạn Phát and Tuệ Nhi,
  profit or loss, VAT split the same way, the odd đồng to Vạn Phát, posted by the accountant. The result
  account returns to zero; the internal account does not, because the machine keeps its own stock.
- The phone is the same responsive web app at 390 px, not a second app. Claim notification is Telegram only,
  one group with one topic per operation step, one-way, carrying customer name, product name and step-unit
  quantity, never a document code.
- NV-00035 Hoàng Kim stays as warehouse with no phone and no sign-in. Six other placeholder employees were
  removed from production.

## 7. Open, with who decides

| Item | Who | Note |
| :--- | :--- | :--- |
| B5: move v2 data | operator gives v2 read access | the mapping script must be rewritten against the `partner` shape first |
| M1: build `unit` into money and inventory | agent, model already decided | the column must exist from their first migration |
| Next catalog rows: product spec, BOM, print tool, employee master | agent | C3, C4, C7, C6 in `docs/FEATURES.md` |

## 8. Where to look

- Business rules: `docs/business/*.md`, one rule one home.
- Open work: `docs/BACKLOG.md`.
- History and why: `docs/decisions.tsv`; the archive only answers why.
- Run logs and audits: `.opencode/runs/`.
- Module shape and enforcement: `docs/POLICY.md`.
- ERPNext alignment: `docs/business/glossary.md` section 17.

## 9. Do not

- Push, deploy, or merge without an explicit instruction.
- Edit or delete a `decisions.tsv` row; move it to the archive and add the new one.
- Invent a rule, a label, a field, or a status.
- Accept a worker's claim without running the command yourself.
- Route a one-file edit through pstack, or run the gate twice on the same tree.
