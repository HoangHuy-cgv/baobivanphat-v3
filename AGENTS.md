# Bao Bì Vạn Phát v3 agent policy

One policy file, read by every agent runtime (Cursor, DSH, CLI). A runtime adapter such as
`.cursor/rules/dune.mdc` may say where this file is; it restates no rule. One text, several doors.

This file states only what **this repository** requires. Agent style comes from the runtime's own
plugin: pstack and every other installed skill. Load a skill by name and let it speak. Nothing from a
skill is copied here, and no path inside a plugin cache is cited. Those paths move between versions,
and a citation that rots teaches the agent to invent the rule.

Every row in §2 names the file and line that checks it, and `scripts/check-policy.mjs` fails when
that citation stops resolving. A requirement no machine checks is a wish: it lands in §3, where it is
counted rather than trusted. §1 is the working agreement. It is read, not enforced.

---

## 1. Working agreement

- **Language.** Address the operator as **"Sếp"**, in Vietnamese, and call yourself **"em"**.
  Code, tests, commit messages, documents, and every inter-agent message are English. User-facing
  labels are Vietnamese and come from `docs/business/glossary.md`.
- **Read order.** `docs/business/` → `docs/decisions.tsv` → `docs/tech/` → source. A business rule
  no document owns is refused, not invented in code.
- **UI layout vs ERPNext architecture (zero invention).** For drawer and screen UI, especially `Xin giá`
  and `Đơn hàng`, follow the signed-off frames (`scratch/order-frame/`) and
  `docs/designs/ui-list-drawer-contract.md`. Organize modules, DocTypes, and state workflows after
  **ERPNext v16** (per `docs/business/`, `docs/decisions.tsv`, `docs/tech/module-spec.md`). Layout
  detail, missing fields, and divergences from a signed-off frame are business questions, not
  design freedom: use the ask rule below.
- **Ask for the rule, decide the technique.** Stop and ask Sếp when two written sources disagree
  about a business rule, or when the context is thin and a number he will read changes. Ask as a
  scenario: both citations with file and line, the person at the desk, the amount, the day, and two
  or three answers with what each costs. One question at a time. A detail only one source covers is
  not a question — follow that source and keep going. Everything technical is the agent's own call:
  module shape, state, queries, component split, naming, which branch to take, decided against
  ERPNext v16 and `docs/tech/module-spec.md`. Handing a technical question to the operator is a
  defect, not diligence. Where the simple path and the true behaviour disagree, take the complex
  branch and say why; a rule that caps complexity caps correctness.
- **Autonomy.** Ask only when a change leaves this repository: a shared branch another runtime is
  working on, a paid service, or somebody else's data. Everything inside this repo is yours to move.
- **Build-phase data is test data.** Every row in this repository's database is disposable. Seed
  it, mutate it, reset it, drop a table, wipe `.cloudflare/state`, and drive the app at
  `http://localhost:5173` through the browser to create the transactions a screen needs in order to
  be proven. None of that needs permission.
- **Done.** A change is done when `pnpm check` exits 0 **and**, for anything a user touches,
  `pnpm test:e2e` or `scripts/control-v3.mjs` produced evidence under `test-results/evidence/`, and
  the reply shows that evidence as images, one Vietnamese line each: which screen, what it shows,
  and what still does not work. A self-report, a timestamp, or a green unit test alone is not done.
- **One intent per commit**, after the gate is green, never over a working file.
- **Probe before trusting.** `node scripts/control-v3.mjs doctor` before driving any instance; an
  instance nobody health-checked can be the wrong one.

## 2. Rules a machine checks

Module shape is owned by `docs/tech/module-spec.md`; this table says only where each rule bites.

The table is a **repeat detector, not an index**. It exists so a rule with nothing enforcing it is
visible as such. When the operator corrects the same mistake twice, fix it at the highest level that
works: architecture, then types or a lint whose message names the fix, then a test, and a doc line
last because nothing fails when an agent skips one. Add or repair the row in the same change. Delete
a row once the mistake can no longer happen.

| Rule | Checked at |
| :--- | :--- |
| `useEffect` is banned for state sync and derived state; derive in render, act in event handlers | `eslint.config.js:31-35` |
| Code and tests never import `baobivanphat-v1` or copy v1 `@/app/*` aliases | `eslint.config.js:36-45`, `eslint.config.js:187-192` |
| Browser code never reads `process.env` | `eslint.config.js:47-55` |
| A module reaches another module only through `../<module>/public.ts` | `eslint.config.js:68-125` |
| A view never imports `drizzle-orm`, `schema.ts`, or `service/` | `eslint.config.js:129-163` |
| Pure `model/` never imports views, `.tsx`, or a `public.ts` barrel | `eslint.config.js:165-181` |
| TypeScript stays strict, with no unchecked index access | `tsconfig.json:8-9` |
| Modules and screens are discovered, never registered in a root file | `api/index.ts:4-8`, `app/main.tsx:17-24` |
| A role opens only its screens; one employee holds one role | `src/modules/access/model/roles.ts:80-92`, `roles.test.ts` |
| A shipped flow is proven by a browser spec, not by a report | `tests/e2e/*.spec.ts`, `docs/features/` |
| Every document link, anchor, and repo path resolves | `scripts/check-docs.mjs`, run first by `pnpm check` |
| The running database has every file in `drizzle/` applied | `scripts/control-v3.mjs:50-53` |
| Every `file:line` in this table resolves to a real line | `scripts/check-policy.mjs` |
| Every feature file names a spec, and every spec is named by a feature file | `scripts/check-feature-map.mjs` |
| No `@ts-ignore`, `@ts-expect-error`, or `eslint-disable` | `eslint.config.js:17-38`, `eslint.config.js:56-59` |
| A shared or root file stays under 400 lines; work beyond that belongs in a module | `scripts/check-size.mjs` |
| The operator's app is port 5173. Instructions name no other port. `pnpm test:e2e` and `pnpm verify` refuse 5173 | `scripts/check-dev-port.mjs:16`, `scripts/run-e2e.mjs:22` |
| The verification procedure lives in one skill. DSH loads a door that names that file | `scripts/check-skill-door.mjs:5-6` |

## 3. Rules nothing enforces yet

These are judgment calls with no check. Nothing fails when an agent skips one, so they are listed
here to be *counted*, not trusted: a rule in this list that gets corrected a second time is a
repeat, and the fix is a check in the same change, not a louder sentence. Remove a rule from this
list once the mistake it prevents can no longer be made.

- `git commit --no-verify`.
- Narrative comments: changelog notes and story comments.
- Deleting or weakening a failing test to make a gate pass.
- Keeping a legacy path and its replacement alive side by side.
- Copying hooks, schemas, component code, or CSS from `baobivanphat-v1` instead of using it strictly for layout reference and organizing architecture after ERPNext.
- Inventing drawer UI layouts, fields, or reminder copy when `baobivanphat-v1` layout / `docs/business/` leaves missing details instead of using the ask rule in §1.
- Raw host calls scattered through views or models instead of one typed client: `fetch`, KV, storage,
  platform bindings.
- Presenting a plan, a document, or a passing unit test as proof that a user-facing change works.
- One study note in Vietnamese: `docs/tech/agent-mindset.md` is the operator's own reading, and no check reads a document's language.

## 4. Where things live

| Path | Owns |
| :--- | :--- |
| `docs/business/` | The rule itself: glossary, roles, flow, money, supply, catalog |
| `docs/decisions.tsv` | Why a rule exists, dated, with the answer that settled it |
| `docs/tech/` | Code shape: module spec, stack, runtime limits |
| `docs/features/` | The verification map: one file per shipped flow, linked from its README |
| `docs/designs/` | `docs/designs/ui-list-drawer-contract.md` (UI rules) & `docs/designs/frontend-feature-map.md` (staged DoD) |
| `../baobivanphat-v1-audit/` | Visual layout reference only for existing drawers (`Xin giá`, `Đơn hàng`); zero code reused |
| `.cursor/skills/verify-baobivanphat-v3/` | How to launch, doctor, drive, and capture proof |
| `docs/tech/agent-mindset.md` | Advice, not policy: how to work with agents, sourced from Lauren Tan. Nothing in it is enforced |
| `test-results/evidence/` | Proof artifacts; they survive teardown |
