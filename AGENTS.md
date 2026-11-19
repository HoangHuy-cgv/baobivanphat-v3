# Bao Bì Vạn Phát v3

Every enforced rule is a row in `docs/tech/gates.md`; `scripts/check-policy.mjs` fails when a
citation there stops resolving. Rules that need judgment are the Judge rubric below. The other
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
- **Mandatory UI Laws (automatic FAIL in review & judge if violated — never optional; full contract in `docs/designs/ui-contract.md`):**
  1. **Short-name only (`name`).** Every table cell, picker, header, and drawer line MUST display short `name` only (never `full_name`, raw machine codes `DH-`/`BG-`/`SP-`/`DT-`/`PO-`/`PN-`/`IN-`, or verbose concatenated specs that truncate with `...`). Legal `full_name` is strictly for printing and file exports.
  2. **Column header alignment parity.** Every table column header (`<th>`) MUST align directly with rendered column data (`<td>`): text columns left-aligned, numeric columns right-aligned (`.num`), and badge/progress columns centered directly over their fixed data footprint.
  3. **Shared borderless Drawer print icon.** Every printable drawer MUST pass `onPrint` to `Drawer` (which renders the shared `32×32px` borderless transparent printer SVG icon button alongside close button `×` in `.drawer-header__actions`). Never render custom print buttons inside `status` or use custom bordered text `[ In ]` buttons.
  4. **Smart date formatting everywhere.** Same calendar year MUST display `dd/MM` (e.g. `18/11`); a different year MUST display `dd/MM/yyyy` (e.g. `18/11/2025`), applied identically across every list table and every drawer via `formatSmartDate()`.
  5. **The 4 Drawer bans.** Zero external labels, zero secondary lines, zero nested boxes, zero explanatory titles.
  6. **100% Peer layout parity & zero custom layout wrappers.** Every screen MUST match established patterns of peer screens (`/sales`, `/quotations`, `/catalog`, `/money`). Every list page strictly uses `.catalog-toolbar` single-row (tabs on left, search/actions on right; zero standalone `<h1>` screen titles) followed by `<section className="catalog-section"><div className="catalog-table-wrap table-wrap--scroll"><table className="catalog-table">...</table></div></section>`. BANNED: custom table wrappers (e.g. `.purchase-table-wrap`), card borders, border-radius, background fills on tables, nested card boxes, or custom outer padding.
  7. **Single action path (Zero competing duplicate CTAs).** Never duplicate action buttons for the same intent in both toolbar and row. If an action is initiated from table rows (e.g. creating PO from demand on Tab 1), the toolbar MUST NOT have a duplicate button.
  8. **Drawer minimalism (ERP standard).** Centralize record lifecycle inside the primary View Drawer. 1-step actions (such as receiving goods against a PO) MUST be executed inline inside the View Drawer rather than spawning separate redundant drawers. Reversal actions (such as returning goods) MUST be contextualized directly to the specific received shipment.
  9. **Reliable visual evidence (Zero black/blank captures).** Every screenshot captured in E2E tests MUST explicitly await target component visibility (`expect(locator).toBeVisible()`) and DOM stability before calling `page.screenshot()`. Blank or darkened captures (`#110f0d`) are an immediate test failure.

## Loop

- Every PR runs the `reviewer` subagent on its head sha. A PR that touches no gate-class path
  merges when CI is green and the reviewer finds nothing; there is no human verdict and no token.
  The classes are `scripts/merge-when-green.mjs#GATE_PATHS`.
- A PR that touches a gate-class path also runs the `judge` subagent, and one human ACCEPT for the
  head commit is required. If either finds a real problem, fix it once, push, and re-run only the
  judge on the new head. How the judge records a verdict that `pnpm merge` accepts is defined in
  `docs/tech/gates.md`.
- When the judge escalates, stop and state the one decision needed.

## Done

- `pnpm check` passes locally with exit 0. It is the only local gate; CI runs the browser suite on
  the head commit (a docs-only PR skips it) and is the merge record, and its `e2e-screenshots-<shard>` artifacts show the
  screens.
- A commit that exists on one disk is not the record.
- A merge into main happens only through `pnpm merge --pr <n>` (`docs/tech/gates.md`).

## Judge rubric

The judge rejects a PR that breaks one of these. No script can decide them, so this list is their
only home.

- A user-visible behavior or contract change updates its owning business, design, or feature map
  doc (`docs/business/`, `docs/designs/`, `docs/FEATURES.md`, `docs/features/`).
- A fix follows a reproduced failure: its artifact (`.audit/playwright/`, logs) or the CI run on
  the same commit. A failure CI does not reproduce on that commit is reported with its evidence, not
  fixed.
- Business rules come from `docs/business/` and `docs/decisions.tsv`. A rule no document owns is
  never invented in code; a missing field or a divergence from a signed frame is escalated as a
  business question.
- Unaccented Vietnamese in code, docs, or commit messages (for example `sua loi`) is flagged when
  seen.
- No assertion is weakened to turn a run green: no loosened `expect(`, deleted check, or widened
  tolerance.
- The Mandatory UI Laws above hold.
