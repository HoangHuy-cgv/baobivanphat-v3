# Bao B├¼ Vß║ín Ph├ít v3 agent policy

One policy file, read by every AI agent operating in this repository.
It restates no rule: one text, one single source of truth.

This file states only what **this repository** requires. Agent style comes from the runtime's own
plugin: pstack and every other installed skill. Load a skill by name and let it speak. Nothing from a
skill is copied here, and no path inside a plugin cache is cited. Those paths move between versions,
and a citation that rots teaches the agent to invent the rule.

Every row in ┬º2 names the file and line that checks it, and `scripts/check-policy.mjs` fails when
that citation stops resolving. A requirement no machine checks is a wish: it lands in ┬º3, where it is
counted rather than trusted. ┬º1 is the working agreement. It is read, not enforced.

---

## 1. Working agreement

- **Language.** Address the operator as **"Sß║┐p"**, in Vietnamese, and call yourself **"em"**.
  Code, tests, commit messages, documents, and every inter-agent message are English. User-facing
  labels are Vietnamese and come from `docs/business/glossary.md`, whose label rows carry a
  `namespace/code` key. `src/labels/glossary.gen.ts` is generated from those rows and a view reads a
  label only through `src/labels/index.ts`; `docs/tech/labels.md` owns the pipeline.
- **Read order.** `docs/business/` ΓåÆ `docs/decisions.tsv` ΓåÆ `docs/tech/` ΓåÆ source. A business rule
  no document owns is never invented in code: stop, ask Sß║┐p one concrete question, then continue.
- **UI layout vs ERPNext architecture (zero invention).** For drawer and screen UI, especially `Xin gi├í`
  and `─É╞ín h├áng`, follow the signed-off frames (`scratch/order-frame/`) and
  `docs/designs/ui-list-drawer-contract.md`. Organize modules, DocTypes, and state workflows after
  **ERPNext v16** (per `docs/business/`, `docs/decisions.tsv`, `docs/tech/module-spec.md`). Layout
  detail, missing fields, and divergences from a signed-off frame are business questions, not
  design freedom: use the ask rule below.
- **Ask for the rule, decide the technique.** Ask Sß║┐p when two sources disagree on a business rule,
  or when thin context changes a number he will read: quote both, name the person, the amount, the
  day, offer two answers with their cost, one question at a time. Everything technical is the
  agent's call, against ERPNext v16 and `docs/tech/module-spec.md`; a technical question sent to him
  is a defect. Take the complex branch when the behaviour needs it, and say why.
- **Autonomy.** Ask only when a change leaves this repository: a shared branch another runtime is
  working on, a paid service, or somebody else's data. Everything inside this repo is yours to move.
- **Build-phase data is test data.** Every row is disposable: seed, mutate, reset, drop, wipe
  `.cloudflare/state`, and drive `http://localhost:5173` to create whatever a screen needs proving.
  No permission needed.
- **Done.** A change is done when `pnpm check` exits 0 **and**, for anything a user touches,
  `pnpm test:e2e` or `scripts/control-v3.mjs` produced evidence under `.audit/evidence/`, and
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

Rules live here. `docs/tech/gates.md` holds the file and line that proves each one, and
`scripts/check-policy.mjs` fails when that proof stops resolving or the two lists disagree.

| Rule | Gate |
| :--- | :--- |
| `useEffect` is banned for state sync and derived state; derive in render, act in event handlers | `eslint.config.js` |
| Code and tests never import `baobivanphat-v1` or copy v1 `@/app/*` aliases | `eslint.config.js` |
| Browser code never reads `process.env` | `eslint.config.js` |
| App and module code never call raw `fetch()`; use `apiFetch` from `src/modules/platform/public.ts` | `eslint.config.js` |
| Browser views never call raw `response.json()`; decode via `readJson` / `tryReadJson` | `eslint.config.js` |
| A module reaches another module only through `../<module>/public.ts` | `eslint.config.js` |
| A view never imports `drizzle-orm`, `schema.ts`, or `service/` | `eslint.config.js` |
| Pure `model/` never imports views, `.tsx`, or a `public.ts` barrel | `eslint.config.js` |
| TypeScript stays strict: no `any`, no unused locals/params, no unchecked index access | `tsconfig.json`, `eslint.config.js` |
| Modules and screens are discovered, never registered in a root file | `api/index.ts`, `app/main.tsx` |
| A role opens only its screens; one employee holds one role | `src/modules/access/model/roles.ts`, `roles.test.ts` |
| A shipped flow is proven by a browser spec, not by a report | `tests/e2e/*.spec.ts`, `docs/features/` |
| E2E specs import from `tests/e2e/fixture.ts` so pageerror, HTTP 5xx, console.error, and viewport fit run automatically | `eslint.config.js`, `tests/e2e/fixture.ts` |
| Static lint, types, policy, architecture, and size run automatically on every commit | `.githooks/pre-commit` |
| Tests never use `.skip`, `.only`, or `.todo` | `eslint.config.js` |
| Every API route declares `access` (`public`, `authenticated`, or `employee`), and `employee` routes are covered by a module password gate | `src/modules/platform/route.ts`, `api/app.test.ts` |
| Every document link, anchor, and repo path resolves | `scripts/check-docs.mjs` |
| Drizzle migrations stay consistent with schema and worker/client bundles build | `scripts/check.mjs` |
| The running database has every file in `drizzle/` applied | `scripts/control-v3.mjs` |
| Every `file:line` in this table resolves to a real line and anchor | `scripts/check-policy.mjs` |
| Every feature file names a spec, and every spec is named by a feature file | `scripts/check-feature-map.mjs` |
| Proof lives in `.audit/evidence`, outside every directory `pnpm clean` removes, and no file under `tests/` writes to `test-results` | `scripts/check-evidence-path.mjs` |
| No `@ts-ignore`, `@ts-expect-error`, or `eslint-disable` | `eslint.config.js` |
| Every module declares `manifest.ts` forming an acyclic `depends` DAG, imports match `depends`, and each SQL table has one owner | `scripts/check-architecture.mjs` |
| The operator's app is port 5173. Instructions name no other port. `pnpm test:e2e` and `pnpm verify` refuse 5173 | `scripts/check-dev-port.mjs`, `scripts/run-e2e.mjs` |
| The verification procedure lives in `.agents/skills/verify-baobivanphat-v3/` | `scripts/check-skill-door.mjs` |
| A label is declared once in the glossary, the registry is generated from it, and no view or service holds a second copy | `scripts/check-labels.mjs` |
| Every namespace marked shipped is rendered, and a planned one is not rendered yet | `scripts/check-labels.mjs` |

## 3. Rules nothing enforces yet

These are judgment calls with no check. Nothing fails when an agent skips one, so they are listed
here to be *counted*, not trusted: a rule in this list that gets corrected a second time is a
repeat, and the fix is a check in the same change, not a louder sentence. Remove a rule from this
list once the mistake it prevents can no longer be made.

- `git commit --no-verify`.
- Narrative comments: changelog notes and story comments.
- Weakening assertions in a failing test (silencing via `.skip`/`.only`/`.todo` is already banned by ESLint).
- Inventing drawer UI layouts, fields, or reminder copy when `baobivanphat-v1` layout / `docs/business/` leaves missing details instead of using the ask rule in ┬º1.
- Presenting a plan, a document, or a passing unit test as proof that a user-facing change works.
- A brand new concept whose Vietnamese appears in exactly one view and nowhere else. The label gate catches a literal that repeats a registered text or recurs across files, so a one-off name in one file needs the reviewer.

## 4. Where things live

| Path | Owns |
| :--- | :--- |
| `docs/business/` | The rule itself: glossary, roles, flow, money, supply, catalog |
| `docs/decisions.tsv` | Why a rule exists, dated, with the answer that settled it |
| `docs/tech/` | Code shape: module spec, stack, runtime limits, and the label pipeline in `docs/tech/labels.md` |
| `docs/features/` | The verification map: one file per shipped flow, linked from its README |
| `docs/designs/` | `docs/designs/ui-list-drawer-contract.md` (UI rules) & `docs/designs/frontend-feature-map.md` (staged DoD) |
| `../baobivanphat-v1-audit/` | Visual layout reference only for existing drawers (`Xin gi├í`, `─É╞ín h├áng`); zero code reused |
| `.agents/skills/verify-baobivanphat-v3/` | How to launch, doctor, drive, and capture proof |
| `.audit/evidence/` | Proof artifacts. They survive `pnpm clean`, not `git clean -xfd`; ignored, so they never travel with a clone or a GitHub review |
