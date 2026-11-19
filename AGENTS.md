# Bao Bì Vạn Phát v3

Every enforced rule is a row in `docs/tech/gates.md`; `scripts/check-policy.mjs` fails when a
citation there stops resolving. Rules that need judgment are the Review rubric below. The other
sentences are guidance, and where one restates a row, the row wins.

## Commands

- `pnpm check` — fast local deterministic gate (docs, policy, comments, architecture, labels,
  English, features, dev port, binding types, typecheck, lint, build, unit tests).
- `pnpm test:e2e [spec]` — the browser suite. CI runs it on every PR that is not docs-only; agents do not run it locally
  before a PR. Run one spec locally only to reproduce a failure CI reported. How CI scopes, shards,
  and verifies the run is `docs/tech/gates.md`.
- `pnpm db:migrate` — applies `drizzle/*.sql` in file order to the running dev database.
- `node scripts/control-v3.mjs doctor` — before driving any instance.
- `node scripts/control-v3.mjs snapshot|console|network-log --out <dir>` — writes its own
  `.json`, `.exit`, and `.stderr`.
- Build data is disposable: wipe `.cloudflare/state` and drive `localhost:5173` to create what a
  screen needs.

## Boundaries

- `../baobivanphat-v1-audit/` is layout reference; no code is reused.
- **Mandatory UI Laws (the full contract and this numbering are owned by `docs/designs/ui-contract.md` §2):**
  A law that a deterministic gate owns has a row in `docs/tech/gates.md` naming it. Rows exist for short-name and smart date. No row exists for the shared print icon. Alignment parity and the drawer bans stay review-enforced. Laws 6-9 live in the owning contract and are review-enforced through rubric R6.
  1. **Short-name only (`name`).** Every table cell, picker, header, and drawer line MUST display the short `name` only (never `full_name`, raw machine codes, or verbose concatenated specs that truncate with `...`). Legal `full_name` is strictly for printing and file exports.
  2. **Column header alignment parity.** Every table column header (`<th>`) MUST align directly with rendered column data (`<td>`): text columns left-aligned, numeric columns right-aligned, and badge/progress columns centered directly over their fixed data footprint.
  3. **Smart date formatting everywhere.** On screen, the same calendar year MUST display `dd/MM` (e.g. `18/11`) and a different year MUST display `dd/MM/yyyy` (e.g. `18/11/2025`), applied identically across every list table and every drawer. Printed documents (`window.print` or a print sheet) MUST always show the full year `dd/MM/yyyy`.
  4. **Shared borderless Drawer print icon.** Every printable drawer MUST use the shared borderless transparent printer SVG icon button from `Drawer` (identical to `/sales` and `/quotations`), never a custom bordered text `[ In ]` button.
  5. **The 4 Drawer bans.** Zero external labels, zero secondary lines, zero nested boxes, zero explanatory titles.

## Loop

- A PR merges only through `scripts/merge-when-green.mjs`, which merges the PR head sha when every
  unconditional job in `check.yml` and `pr-body.yml` is green on that head and the PR is still on it.
  CI is the merge decision; there is no human verdict, approving review, or token.
- The `reviewer` subagent, defined by Lead, runs on every PR head sha as advisory. It reads the
  residual rubric below plus the verification artifacts (the `e2e-screenshots-<shard>` images and the
  `.audit/evidence/` result files); it never re-reads what a gate already decides. Its verdict does not
  gate a merge.
- When the reviewer finds a real problem, fix it once and push. When it escalates, stop and state the
  one decision needed.

## Done

- `pnpm check` passes locally with exit 0. It is the only local gate; CI runs the browser suite on
  the head commit (a docs-only PR skips it) and is the merge record, and its `e2e-screenshots-<shard>` artifacts show the
  screens.
- A commit that exists on one disk is not the record.
- A merge into main happens only through `pnpm merge --pr <n>` (`docs/tech/gates.md`).

## Review rubric

The reviewer files a finding on a PR head that breaks one of these. No script can decide them, so this
list is their only home; a finding cites the bullet it breaks (R1, R2, and so on).

- **R1.** A user-visible behavior or contract change updates its owning business, design, or feature map
  doc (`docs/business/`, `docs/designs/`, `docs/FEATURES.md`, `docs/features/`).
- **R2.** A fix follows a reproduced failure: its artifact (`.audit/playwright/`, logs) or the CI run on
  the same commit. A failure CI does not reproduce on that commit is reported with its evidence, not
  fixed.
- **R3.** Business rules come from `docs/business/` and `docs/decisions.tsv`. A rule no document owns is
  never invented in code; a missing field or a divergence from a signed frame is escalated as a
  business question.
- **R4.** Unaccented Vietnamese in code, docs, or commit messages (for example `sua loi`) is flagged when
  seen.
- **R5.** No assertion is weakened to turn a run green: no loosened `expect(`, deleted check, or widened
  tolerance.
- **R6.** The Mandatory UI Laws above hold.

A finding that recurs becomes a deterministic gate in `docs/tech/gates.md`, not another bullet here
(DERIVED from the Lauren Tan correction ladder; no numeric threshold).
