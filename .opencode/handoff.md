# Handoff: paste this into a fresh session

Repo: `C:\Workspace\repos\work\baobivanphat-v3`, branch `main`, HEAD `84ce638`, working tree clean.
Written 2026-11-03 at the end of a long session. Everything below is measured, not remembered.

## 1. The role

You are Lauren mode: chief of staff for the operator. The contract is
`C:\Workspace\docs\usage\LAUREN-MODE.md`. Read it first, then the workspace `AGENTS.md`, then the repo
`AGENTS.md`, `docs/BACKLOG.md`, and `docs/decisions.tsv`.

What the role does, in order:

1. Classify the work before choosing a route.
2. Write a brief: goal, done when, see what, plus the real constraints. Briefs to workers are English;
   reports to the operator are Vietnamese, conclusion first, one screen.
3. Grade with three things and nothing else: the command output you ran yourself, the diff, and one
   sentence naming what was not verified. Never grade from a worker's self-report.
4. Never do the worker's job. Compose the brief, then judge the result.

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
| | 2+ files, or new behaviour | pstack |

Measured: a test-only change routed to a plain agent took 11 turns and 467 characters of prose. The same
kind of edit routed to pstack took 31 to 118 turns and about 9,300 characters.

## 3. Working habits that were measured

- The reviewer runs `pnpm check` and the full browser suite. The worker runs only the spec it touched and
  never the gate. Measured before this rule: 143 gate runs across 22 workers, 6.5 per task.
- Name the files in the brief. Measured: 735 read, grep and glob calls across 22 workers, many of them
  looking for files a brief could have named.
- Never two writers on the same files. One collision cost a full revert of a partner build.
- Before an architecture change, settle the model with the operator first. Building first and reverting
  cost 179 turns.

## 4. State of the build

Modules that exist: `access`, `platform`, `catalog`. Six screens are declared, four have views; `sales`,
`purchase`, `production`, `money`, `print`, `delivery`, `inventory` have no screens yet.

Built and proven:

- Sign-in with a five-attempt lockout, forced password change, Director unlock from the catalog screen.
- Refusal screen for a role that opens a screen it does not own.
- Document codes: one `code_allocation` table, `PREFIX-NNNNN` for masters, `PREFIX-YYMM-NNN` for documents,
  retry-safe, monthly boundary at 00:00 Vietnam time.
- Change log: one row per changed field, human edits only, append-only, triggers refuse update and delete.
- Catalog: one `partner` record with the customer role, the supplier role, or both. Identity shared, role
  fields separate, per-role payment mode, authority per field, receivables and payables never net. The
  `material` master is separate and is the item a purchase line buys.
- Gates: 11 steps in `pnpm check`, including glossary coverage, code sequences, change log; 7 browser specs;
  `pnpm verify` 27 acceptance checks.

Migrations: `0000` to `0006` locally. **Production has only `0000` and `0001`.** No deploy since those.

## 5. Decisions in force

- One partner record with roles. Code prefix `DT` replaced `KH` and `NCC`. Evidence: SAP S/4HANA, Dynamics
  365 and Odoo all keep one party with roles; ERPNext deliberately does not.
- Payment vocabulary is `prepaid` and `postpaid` for both customer and supplier, stored per role. Prepaid
  means paid before receipt, either as a deposit or at the moment of receipt. Postpaid means goods first,
  payment later. A silk supplier is always postpaid. The one-way rule applies to the customer role only.
- The blowing machine is an accounting unit with its own revenue, cost, stock and cash, no legal identity,
  no bank account, and Vạn Phát acts as treasurer. Every stock movement, voucher and document carries one
  `unit`. A cost center cannot carry this; that is audited in `docs/tech/erpnext-cost-center-2026-11-03.md`.
- One settlement document per month splits the unit result in two equal halves, to Vạn Phát and Tuệ Nhi,
  profit or loss, VAT split the same way, odd đồng to Vạn Phát, posted by the accountant. The result account
  returns to zero; the internal account does not, because the machine keeps its own stock.
- The phone is the same responsive web app at 390 px, not a second app. Claim notification is Telegram only,
  one group with one topic per operation step, one-way, carrying customer name, product name and step-unit
  quantity, never a document code.
- NV-00035 Hoàng Kim stays as warehouse with no phone and no sign-in. Six other placeholder employees were
  removed from production.

## 6. Open, with who decides

| Item | Who | Note |
| :--- | :--- | :--- |
| Apply migrations `0002` to `0006` to production | agent, approved | `cf d1 migrations apply`, order matters, then deploy |
| Deploy | operator's explicit order | push to `main` runs the deploy job after both gates |
| B5: move v2 data | operator gives v2 read access | must be rewritten against the `partner` shape first |
| Three label collisions | operator | `Trả NCC` means both goods returned and money paid; `Kho` and `Sản xuất` are both a role and a screen |

Every screen string is labelled except those three. `tax_code` reads "Mã số thuế".

## 7. Where to look

- Business rules: `docs/business/*.md`, one rule one home.
- Open work: `docs/BACKLOG.md` sections 1 to 3.
- History and why: `docs/decisions.tsv`; the archive only answers why.
- Run logs and audits: `.opencode/runs/`.
- Module shape and enforcement: `docs/POLICY.md`.
- ERPNext alignment: `docs/business/glossary.md` section 17.

## 8. Do not

- Push, deploy, or merge without an explicit instruction.
- Edit or delete a `decisions.tsv` row; move it to the archive and add the new one.
- Invent a rule, a label, a field, or a status.
- Accept a worker's claim without running the command yourself.
- Route a one-file edit through pstack, or run the gate twice on the same tree.
