# Bao Bì Vạn Phát v3

Every enforced rule is a row in `docs/tech/gates.md`; `scripts/check-policy.mjs` fails when a
citation there stops resolving. A rule that is not in that table is not enforced, including the
sentences below.

## Commands

- `pnpm check` — the gate, read after the suite. Its e2e step accepts the result file only from a full run at the current commit, so the order is commit, `pnpm test:e2e`, `pnpm check`, push.
- `pnpm test:e2e` — the browser suite, for anything a user touches.
- `pnpm test:e2e:changed` — scoped browser specs for a change inside one screen directory; a module path runs that module's closure, and app and unknown paths run the full suite (`docs/tech/e2e-scope.md`).
- `pnpm db:migrate` — applies `drizzle/*.sql` in file order to the running dev database.
- `node scripts/control-v3.mjs doctor` — before driving any instance.
- `node scripts/control-v3.mjs snapshot|console|network-log --out <dir>` — writes its own
  `.json`, `.exit`, and `.stderr`.
- Build data is disposable: wipe `.cloudflare/state` and drive `localhost:5173` to create what a
  screen needs.

## Boundaries

- A change starts by updating the document that owns it, and the same PR carries it (`docs/tech/gates.md`).
- Code, commits, documents, and messages between agents are English. A UI label is Vietnamese,
  decided only in `docs/business/glossary.md` and read through `src/labels/index.ts` (`docs/tech/gates.md`).
- Business rules come from `docs/business/` and `docs/decisions.tsv`. A rule no document owns is
  never invented in code; a missing field or a divergence from a signed frame is a business
  question.
- Everything technical is the agent's call, against those documents. Take the complex branch when
  the behaviour needs it, and say why.
- Never commit `--no-verify`, `.skip`, `.only`, a weakened `expect(`, or an invented label (`docs/tech/gates.md`).
- `../baobivanphat-v1-audit/` is layout reference; no code is reused.

## Loop

- Before you fix a failure, reproduce it. Read its artifact (`.audit/playwright/`, logs) and the CI
  run on the same commit. A failure that CI does not reproduce on that commit is triaged and reported
  with its evidence, not fixed.
- A PR body gives the target, how it was verified, and the evidence.
- Before merge, run the `reviewer` subagent, then the `judge` subagent, each with the PR number and
  head sha. Post the reviewer's FINDINGS and the judge's verdict as one PR comment.
- The judge verdict line that `pnpm merge` reads is defined in `docs/tech/gates.md`.
- When the judge escalates, stop and state the one decision needed.

## Done

- `pnpm check` passes locally apart from the known Windows S4 failure in
  `tests/e2e/sales.spec.ts` test "S4 Mobile 390 create drawer line row and Chốt đơn stay legible and tappable" (right edge 391.05 > 390.5, green on Linux CI); it does not block.
  For anything a user touches, `.audit/evidence/` holds the run's own `.exit`, shown as one line per
  screen: what it shows and what still fails. Local `pnpm check` is fast feedback. The merge record
  is CI on the head commit.
- One intent per commit, staged by path. The suite and the gate run on that commit before it is
  pushed, because the gate only accepts a result file written at the commit it checks. A commit
  that exists on one disk is not the record.
- A merge into main happens only through `pnpm merge --pr <n>` (`docs/tech/gates.md`).
- A plan, a document, or a green unit test is never proof that a screen works.
