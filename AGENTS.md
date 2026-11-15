# Bao Bì Vạn Phát v3 agent policy

Repository rules only. Style comes from pstack. Every enforced rule lives in `docs/tech/gates.md`, and
`scripts/check-policy.mjs` fails when a citation there stops resolving. A rule with no row there is not
enforced, including every sentence below.

## 1. Working agreement

- **Language.** Code, tests, commits, documents, and inter-agent messages are English. A UI label is
  Vietnamese, decided only in `docs/business/glossary.md` and read through `src/labels/index.ts`.
- **Read order.** `docs/business/` → `docs/decisions.tsv` → `docs/tech/` → source. A business rule that
  no document owns is never invented in code.
- **UI and architecture.** Screens follow the signed frames and
  `docs/designs/ui-list-drawer-contract.md`; modules and state workflows follow ERPNext v16 and
  `docs/tech/module-spec.md`. A missing field or a divergence from a signed frame is a business question.
- **Technical authority.** Everything technical is the agent's call, against those documents. Take the
  complex branch when the behaviour needs it, and say why.
- **Build data is test data.** Rows are disposable: wipe `.cloudflare/state` and drive `localhost:5173`
  to create whatever a screen needs proving.
- **Done.** `pnpm check` exits 0 and, for anything a user touches, `pnpm test:e2e` or
  `scripts/control-v3.mjs` wrote evidence under `.audit/evidence/`, shown in the reply as images, one
  line each: the screen, what it shows, what still fails.
- **One intent per commit**, after the gate is green.
- **`node scripts/control-v3.mjs doctor`** before driving any instance; an instance nobody health-checked
  can be the wrong one.
- **`../baobivanphat-v1-audit/` is layout reference only.** Zero code reused.

## 2. What no machine sees

- Narrative comments.
- A weakened assertion in a failing test.
- An invented drawer layout, field, or reminder copy.
- A plan, a document, or a green unit test presented as proof that a user-facing change works.
- `git commit --no-verify`.

## 3. Rules nothing enforces yet

- No stylesheet is linted: ESLint reads `.ts` and `.tsx` files only.
- A stylesheet reached by a `<link href>` or a bundler alias rather than by an at-rule is not checked.
- A token declared in a stylesheet outside `src/modules` is not checked.
- A test importing a module through a non-relative alias is not checked.
- A new Vietnamese label that appears in one file and in no glossary row is not matched by the label check.

## 4. Where things live

| Path | Owns |
| :--- | :--- |
| `docs/business/` | The rules and the label vocabulary |
| `docs/tech/` | Code shape, the label pipeline, and the gate evidence in `docs/tech/gates.md` |
| `docs/features/` | One file per shipped flow, with the browser spec that proves it |
| `.audit/evidence/` | Proof. It survives `pnpm clean`, not `git clean -xfd`, and never travels with a clone |
