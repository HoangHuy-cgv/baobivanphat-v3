# Bao Bì Vạn Phát v3

Every enforced rule is a row in `docs/tech/gates.md`; `scripts/check-policy.mjs` fails when a
citation there stops resolving. Rules a script cannot check are listed under Unchecked in that
file. The sentences below are guidance, and where one restates a row, the row wins.

## Commands

- `pnpm check` — fast local deterministic gate (docs, policy, comments, architecture, labels,
  features, dev port, binding types, typecheck, lint, build, unit tests).
- `pnpm test:e2e` — the browser suite, for anything a user touches (run `pnpm test:e2e:changed` to print the scoped `tests/e2e/<spec>.spec.ts` list from `scripts/e2e-changed.mjs`, or pass spec paths directly). How CI scopes, shards, and verifies the run is `docs/tech/gates.md`.
- `pnpm db:migrate` — applies `drizzle/*.sql` in file order to the running dev database.
- `pnpm verify` — the API acceptance smoke, for changes under `src/modules/access/` or `api/`
  (refuses port 5173; point `VERIFY_BASE_URL` at a scoped server).
- `node scripts/control-v3.mjs doctor` — before driving any instance.
- `node scripts/control-v3.mjs snapshot|console|network-log --out <dir>` — writes its own
  `.json`, `.exit`, and `.stderr`.
- Build data is disposable: wipe `.cloudflare/state` and drive `localhost:5173` to create what a
  screen needs.

## Boundaries

- Update the owning business, design, or feature map doc (`docs/FEATURES.md`, `docs/features/`)
  when user-visible behavior or a contract changes.
- Code, commits, documents, and messages between agents are English. A UI label is Vietnamese,
  decided only in `docs/business/glossary.md` and read through `src/labels/index.ts` (`docs/tech/gates.md`).
- Business rules come from `docs/business/` and `docs/decisions.tsv`. A rule no document owns is
  never invented in code; a missing field or a divergence from a signed frame is a business
  question.
- Everything technical is the agent's call, against those documents. Take the complex branch when
  the behaviour needs it, and say why.
- Never commit `--no-verify`, `.skip`, `.only`, a weakened `expect(`, or an invented label (`docs/tech/gates.md`).
- `../baobivanphat-v1-audit/` is layout reference; no code is reused.
- **Mandatory UI Laws (automatic FAIL in review & judge if violated — never optional; full contract in `docs/designs/ui-contract.md`):**
  1. **Short-name only (`name`).** Every table cell, picker, header, and drawer line MUST display the short `name` only (never `full_name`, raw machine codes, or verbose concatenated specs that truncate with `...`). Legal `full_name` is strictly for printing and file exports.
  2. **Column header alignment parity.** Every table column header (`<th>`) MUST align directly with rendered column data (`<td>`): text columns left-aligned, numeric columns right-aligned, and badge/progress columns centered directly over their fixed data footprint.
  3. **Shared borderless Drawer print icon.** Every printable drawer MUST use the shared borderless transparent printer SVG icon button from `Drawer` (identical to `/sales` and `/quotations`), never a custom bordered text `[ In ]` button.
  4. **Smart date formatting everywhere.** Same calendar year MUST display `dd/MM` (e.g. `18/11`); a different year MUST display `dd/MM/yyyy` (e.g. `18/11/2025`), applied identically across every list table and every drawer.
  5. **The 4 Drawer bans.** Zero external labels, zero secondary lines, zero nested boxes, zero explanatory titles.

## Loop

- Before you fix a failure, reproduce it. Read its artifact (`.audit/playwright/`, logs) and the CI
  run on the same commit. A failure that CI does not reproduce on that commit is triaged and reported
  with its evidence, not fixed.
- A PR body gives the target, how it was verified, and the evidence.
- Before merge, run the `reviewer` subagent with the PR number and head sha, then the `judge`
  subagent unless every file is on the judge-exempt list. Post the reviewer's FINDINGS and the
  judge's verdict as one PR comment. How the judge records a verdict that `pnpm merge` accepts is
  defined in `docs/tech/gates.md`.
- When the judge escalates, stop and state the one decision needed.

## Done

- `pnpm check` passes locally with exit 0. For anything a user touches, run the relevant
  `pnpm test:e2e` specs (the known Windows S4 failure in `tests/e2e/sales.spec.ts` test
  "S4 Mobile 390 create drawer line row and Chốt đơn stay legible and tappable" is green on Linux CI
  and does not block) and keep visual `.audit/evidence/` proof, shown in the reply as one line per
  screen in Vietnamese: which screen, what it shows, and what still fails. Local checks are fast
  feedback; the merge record is CI on the head commit.
- One intent per commit, staged by path. Run `pnpm check` before pushing. A commit that exists on
  one disk is not the record.
- A merge into main happens only through `pnpm merge --pr <n>` (`docs/tech/gates.md`).
- A plan, a document, or a green unit test is never proof that a screen works.
