# Bao Bì Vạn Phát v3 agent policy

One policy file, read by every AI agent operating in this repository.
It restates no rule: one text, one single source of truth.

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
  labels are Vietnamese and come from `docs/business/glossary.md`, whose label rows carry a
  `namespace/code` key. `src/labels/glossary.gen.ts` is generated from those rows and a view reads a
  label only through `src/labels/index.ts`; `docs/tech/labels.md` owns the pipeline.
- **Read order.** `docs/business/` → `docs/decisions.tsv` → `docs/tech/` → source. A business rule
  no document owns is never invented in code: stop, ask Sếp one concrete question, then continue.
- **UI layout vs ERPNext architecture (zero invention).** For drawer and screen UI, especially `Xin giá`
  and `Đơn hàng`, follow the signed-off frames (`scratch/order-frame/`) and
  `docs/designs/ui-list-drawer-contract.md`. Organize modules, DocTypes, and state workflows after
  **ERPNext v16** (per `docs/business/`, `docs/decisions.tsv`, `docs/tech/module-spec.md`). Layout
  detail, missing fields, and divergences from a signed-off frame are business questions, not
  design freedom: use the ask rule below.
- **Ask for the rule, decide the technique.** Ask Sếp when two sources disagree on a business rule,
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

| Rule | Checked at |
| :--- | :--- |
| `useEffect` is banned for state sync and derived state; derive in render, act in event handlers | `eslint.config.js:184-188#useEffect` |
| Code and tests never import `baobivanphat-v1` or copy v1 `@/app/*` aliases | `eslint.config.js:189-198#baobivanphat-v1`, `eslint.config.js:330-335#baobivanphat-v1` |
| Browser code never reads `process.env` | `eslint.config.js:202-207#process` |
| App and module code never call raw `fetch()`; use `apiFetch` from `src/modules/platform/public.ts` | `eslint.config.js:208-217#apiFetch`, `eslint.config.js:227-243#apiFetch` |
| Browser views never call raw `response.json()`; decode via `readJson` / `tryReadJson` | `eslint.config.js:112-119#readJson`, `eslint.config.js:300-310#no-raw-view-json` |
| A module reaches another module only through `../<module>/public.ts` | `eslint.config.js:54-101#noCrossModuleInternals`, `eslint.config.js:244-250#no-cross-module-internals` |
| A view never imports `drizzle-orm`, `schema.ts`, or `service/` | `eslint.config.js:251-281#drizzle-orm` |
| Pure `model/` never imports views, `.tsx`, or a `public.ts` barrel | `eslint.config.js:282-298#Dune 1-way` |
| TypeScript stays strict: no `any`, no unused locals/params, no unchecked index access | `tsconfig.json:8-14#noUnusedLocals`, `eslint.config.js:179-183#no-explicit-any`, `eslint.config.js:322-328#TSAnyKeyword` |
| Modules and screens are discovered, never registered in a root file | `api/index.ts:4-8#import.meta.glob`, `app/main.tsx:19-23#import.meta.glob` |
| A role opens only its screens; one employee holds one role | `src/modules/access/model/roles.ts:84-98#SCREEN_ACCESS`, `roles.test.ts` |
| A shipped flow is proven by a browser spec, not by a report | `tests/e2e/*.spec.ts`, `docs/features/` |
| E2E specs import from `tests/e2e/fixture.ts` so pageerror, HTTP 5xx, console.error, and viewport fit run automatically | `eslint.config.js:345-351#fixture-only`, `tests/e2e/fixture.ts:27-60#attachRuntimeGuard` |
| Static lint, types, policy, architecture, and size run automatically on every commit | `.githooks/pre-commit:4#pre-commit` |
| Tests never use `.skip`, `.only`, or `.todo` | `eslint.config.js:130-139#no-test-skip`, `eslint.config.js:311-317#no-test-skip` |
| Every API route declares `access` (`public`, `authenticated`, or `employee`), and `employee` routes are covered by a module password gate | `src/modules/platform/route.ts:15-16#route-access`, `api/app.test.ts:25-34#employee-route-gates` |
| Every document link, anchor, and repo path resolves | `scripts/check-docs.mjs`, run first by `pnpm check` |
| Drizzle migrations stay consistent with schema and worker/client bundles build | `scripts/check.mjs:13#drizzle-kit check`, `scripts/check.mjs:17#pnpm build` |
| The running database has every file in `drizzle/` applied | `scripts/control-v3.mjs:50-54#schema.pending` |
| Every `file:line` in this table resolves to a real line and anchor | `scripts/check-policy.mjs` |
| Every feature file names a spec, and every spec is named by a feature file | `scripts/check-feature-map.mjs` |
| Proof lives in `.audit/evidence`, outside every directory `pnpm clean` removes, and no file under `tests/` writes to `test-results` | `scripts/check-evidence-path.mjs` |
| No `@ts-ignore`, `@ts-expect-error`, or `eslint-disable` | `eslint.config.js:28-52#noSuppressions`, `eslint.config.js:164-166#no-suppressions` |
| Every module declares `manifest.ts` forming an acyclic `depends` DAG, imports match `depends`, and each SQL table has one owner | `scripts/check-architecture.mjs:80#manifest-owned-tables`, `scripts/check-architecture.mjs:118#manifest-dag`, `scripts/check-architecture.mjs:149#manifest-depends` |
| The operator's app is port 5173. Instructions name no other port. `pnpm test:e2e` and `pnpm verify` refuse 5173 | `scripts/check-dev-port.mjs:16-21#5173`, `scripts/run-e2e.mjs:21-24#5173` |
| The verification procedure lives in `.agents/skills/verify-baobivanphat-v3/` | `scripts/check-skill-door.mjs:5-7#verify-baobivanphat-v3` |
| A label is declared once in the glossary, the registry is generated from it, and no view or service holds a second copy | `scripts/check-labels.mjs#also appears on line`, `scripts/check-labels.mjs#is shared by keys`, `scripts/check-labels.mjs#duplicates registered text`, `scripts/check-labels.mjs#JSX text` |
| Every namespace marked shipped is rendered, and a planned one is not rendered yet | `scripts/check-labels.mjs#mark it planned`, `scripts/check-labels.mjs#flip its Status cell to shipped` |

## 3. Rules nothing enforces yet

These are judgment calls with no check. Nothing fails when an agent skips one, so they are listed
here to be *counted*, not trusted: a rule in this list that gets corrected a second time is a
repeat, and the fix is a check in the same change, not a louder sentence. Remove a rule from this
list once the mistake it prevents can no longer be made.

- `git commit --no-verify`.
- Narrative comments: changelog notes and story comments.
- Weakening assertions in a failing test (silencing via `.skip`/`.only`/`.todo` is already banned by ESLint).
- Inventing drawer UI layouts, fields, or reminder copy when `baobivanphat-v1` layout / `docs/business/` leaves missing details instead of using the ask rule in §1.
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
| `../baobivanphat-v1-audit/` | Visual layout reference only for existing drawers (`Xin giá`, `Đơn hàng`); zero code reused |
| `.agents/skills/verify-baobivanphat-v3/` | How to launch, doctor, drive, and capture proof |
| `.audit/evidence/` | Proof artifacts. They survive `pnpm clean`, not `git clean -xfd`; ignored, so they never travel with a clone or a GitHub review |
