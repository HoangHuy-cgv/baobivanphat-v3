---
name: verify-baobivanphat-v3
description: "Launch, health-check, and drive the Bao Bì Vạn Phát v3 app (React on Cloudflare Workers via Vite) to verify a user-facing path with reproducible evidence: screenshots, ARIA, exit codes, and optional before/after pairs. Use when you must verify a change in the real app, reproduce a UI or refusal bug, or answer what a screen actually does. This is runtime evidence; formal invariants and intent review live in their own layers."
---

# Verify Bao Bì Vạn Phát v3

Office web app for a flexible-packaging factory: orders, buying, stock, production, delivery, money. Vietnamese labels, English codes. The surface a user touches is the browser UI at `http://localhost:5173`; every screen also talks to the worker API under `/api/*`. This skill drives the browser and verifies **one executed user path**. It does not prove a flow invariant or a user's intent.

Read `docs/features/README.md` for the map, then the feature's recipe in the same directory. The recipe's `How to get to it (user POV)` is the canonical list of entry points.

## Where this sits

| Layer | Owns | Here |
| :--- | :--- | :--- |
| Static | `pnpm check`: docs, policy, comments, architecture, typecheck, lint, build, unit tests | CI owns it; this skill does not re-run it |
| Runtime | One user path, role, viewport, and its artifacts | This skill |
| Formal | TLA+ models and user-POV statecharts for three lifecycles | Referenced below, not replaced |
| Intent | A human compares the statechart with the captured before/after | Evidence for that review |

A passing screen is not a proof of a modeled invariant, and a screenshot is not a proof of intent.

## Preconditions

The app the operator opens is `http://localhost:5173`. Port, seeding, and state rules are owned by `AGENTS.md` (`## Commands`) and apply to every drive below.

```powershell
pnpm dev
node scripts/control-v3.mjs doctor
```

Readiness: `GET /api/access/me` answers `401` when the worker is up and you are anonymous. `doctor` exits `0` only when `usable` is `true` and `url` is `http://localhost:5173`.

`POST /api/dev/seed` on this instance answers `409 {"error":"real_data_present"}`. A wipe of `.cloudflare/state` destroys imported data that is not reproducible. `pnpm test:e2e` uses its own `.cloudflare/state-e2e`; it never touches `.cloudflare/state`.

## Evidence paths

Two evidence paths, one explorer:

| Path | Use | Record |
| :--- | :--- | :--- |
| Playwright spec (`tests/e2e/`) | A regression that CI owns | CI result plus uploaded screenshots |
| `control-v3` | Health, one screen, one role, console/network audit | `.json`, `.stderr`, `.exit`, `.png` under `.audit/` |
| `agent-browser` | Interactive exploration, role handoff, visual debugging | No exit/JSON contract; not final evidence |

## Flow evidence: `pnpm test:e2e`

It wipes and recreates `.cloudflare/state-e2e`, applies every `drizzle/*.sql` migration, runs Playwright, then kills the server it started. Do not start that server yourself and do not leave it running. Arguments after `pnpm test:e2e` go straight to `playwright test`.

CI runs the suite on every PR that is not docs-only and is the record; agents do not run it locally before a PR. Run one spec locally only to reproduce a failure CI reported:

```powershell
pnpm test:e2e tests/e2e/sales.spec.ts -g "S1-S2-Gate1"
```

Ready signal: the log line `e2e server http://localhost:<port> state .cloudflare/state-e2e`, then `db:migrate on DB-baobivanphat-v3: <n> applied`. The last line is `e2e done in <n>s exit <code>`; exit `0` is the only pass. A boot that never answers prints `e2e server did not answer at ... within 120s`.

Specs import `tests/e2e/fixture.ts`, which fails the test automatically on `pageerror`, HTTP 5xx, or `console.error`; do not add a duplicate guard or suppress it.

`establishSession` calls `POST /api/dev/session`, which mints a session without a password. That is a bypass, not a sign-in: prove sign-in, lockout, and first-password-change through `/sign-in` with the form, as `first-sign-in.spec.ts` and `sign-in-lockout.spec.ts` do. `POST /api/dev/session` answers `404 not_dev` outside `pnpm dev`.

### One row, one verdict: `node scripts/verify-feature.mjs <ID>`

```powershell
node scripts/verify-feature.mjs C1
```

It reads the row from `docs/FEATURES.md`, runs the test that carries the `@C1` tag through the same server `pnpm test:e2e` owns, and writes `.audit/evidence/C1/verdict-<stamp>.json` beside the test's capture under `.audit/evidence/by-test/`. Exit `0` is pass, `1` is a failed assertion and the last Error block above names it, `2` is blocked and says why: an unknown or planned row, a server that did not come up, or a passing test that wrote no evidence. A shipped row's id is a `@<ID>` tag on every spec it names, so `pnpm test:e2e <spec> -g "@<ID>"` selects exactly that row.

## Single-screen evidence: `control-v3`

```powershell
node scripts/control-v3.mjs open /sales --phone 0901000003 --expect-screen "Đơn hàng" --expect-no-text "Không có quyền"
node scripts/control-v3.mjs open /sign-in --phone none --expect-heading "Đăng nhập"
node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --expect-screen "Đơn hàng" --expect-no-text "Không có quyền" --click sales-create-open --before
node scripts/control-v3.mjs console /sales --phone 0901000003 --expect-screen "Đơn hàng"
node scripts/control-v3.mjs network-log /sales --phone 0901000003
node scripts/control-v3.mjs session --phone 0901000004
```

- `open` prints `{route, url, screen, screenSource, heading, auth}`. `--expect-screen` and `--expect-heading` exit `1` when the landing screen or the `main h1` differs. Use `--expect-screen` by default; most hubs identify through the current nav item, not a `main h1`.
- A role refusal can keep the same heading and nav and add an alert `Không có quyền`. `--expect-heading` alone will not catch it. A run that lands on `Không có quyền` fails by default; pass `--expect-text "Không có quyền"` only when the refusal is the behavior under test. Prove authorized access with `--expect-no-text "Không có quyền"`. `--expect-text` and `--expect-no-text` read the rendered body text.
- `snapshot` writes a PNG and an ARIA JSON tree (route, url, screen, source, heading, auth, viewport, timestamp), plus the run's `.stderr` and `.exit`. `--before` adds `<stem>.before.png` before the click, so a mutation has a before/after pair.
- `console` prints the console messages and page errors the screen logged, and exits `1` on any error. A correct screenshot is not a correct screen.
- `network-log` prints every request that failed or answered `400` or worse, and exits `1` on any. A server that answers `200` with wrong rows leaves this command at `0`: the decode failure shows up in `console` and in the JSON, not here.
- `auth` is `dev-session` when `control-v3` minted a session, `anonymous` for `--phone none`. A `dev-session` artifact cannot prove sign-in or role authorization; prove those through `/sign-in`.
- `--out <dir>` collects a proof under `.audit/evidence/<feature>/`; a relative path resolves at the repo root. Every run writes `<stem>.json`, `<stem>.stderr`, `<stem>.exit`, plus `<stem>.png` for `snapshot`, including a run that fails. A rerun adds a stem instead of overwriting one.
- `--phone none` skips the dev session, for anonymous screens. Default phone is `0901000003`.
- `--click <data-testid>` clicks `[data-testid="..."]` after the page settles, then waits for animations and network to go quiet. `--click` takes a testid only; never CSS, DOM position, or coordinates.
- `--viewport <preset|WxH>` sets the browser viewport (`desktop` = `1920x1080`, `mobile` = `390x844`, or custom `WxH`).
- `--dry-run` prints the plan, the expectation, and every path it would write without launching Chromium or writing files.

### `maintain`

`node scripts/control-v3.mjs maintain` signs in, reads the sidebar, and opens every screen that sidebar offers plus `/sign-in`. The list is discovered from the sidebar, never written down. It prints the screen each one lands on, the label the sidebar promised (`declared`), and whether the two agree. Each result carries `screenSource`: `heading`, `nav`, or `title`. A `title` fallback means the route refused or its loader failed, so the command exits `1`. A run that discovers no screen at all also fails, because a pass that drove nothing is worse than no pass. A footer profile link (`/me`) can legitimately differ from its screen label; `maintain` reports that difference, it does not fail on a label mismatch.

`maintain` checks reachability and reports sidebar-label parity; it does not fail on a label mismatch, and it does not prove feature-map drift, business behavior, or a multi-step flow.

### Exploration only: `agent-browser`

Use Vercel's `agent-browser` for multi-step forms, role switching, or DOM ref debugging. It writes no `.exit`/JSON contract, so its screenshots are not final evidence. Mint a dev session with `session --phone <phone>`, load the state, and close sessions cleanly (`agent-browser close --all`). Final evidence must be a spec or a `control-v3` artifact.

## Formal layer (not replaced by this skill)

- TLA+ models: `docs/tech/tla/` for quotation to order, order and fulfillment, and cash allocation.
- User-POV statecharts: `docs/tech/statecharts.md`.
- Drift test: `tests/unit/tla-statechart-invariants.test.ts`; the gate row is in `docs/tech/gates.md`.
- A screen proves one executed path. TLA+ proves the modeled interleavings.
- If you change a state, guard, transition, or conservation rule, update the statechart and the TLA+ model and run the drift test. A screenshot is not enough.
- Lean algorithm proofs are not covered yet (`docs/tech/gates.md` §Not covered).

## Intent check

Open `docs/tech/statecharts.md`, name the transition this change affects, and compare the captured before/after (or the spec's trace) with that transition. If the app and the statechart disagree, stop: either the code or the statechart is wrong. Do not silently accept the screen as the new truth.

## Evidence

Canonical rule set: `docs/features/README.md` §Proof and skip reporting. This section adds the tool-specific evidence schema.

Write evidence to `.audit/evidence/<feature>/`. `snapshot` writes `.audit/evidence/control-v3/<slug>-snapshot[-<viewport>]-<stamp>.png|.json`, beside `.stderr` and `.exit`; pass `--out` to collect under `.audit/evidence/<feature>/`. That tree survives e2e runs because Playwright's `outputDir` is `.audit/playwright`. `.audit/` is gitignored, so a local path is not portable; hand over the CI artifact or the exact file paths.

Tool-specific evidence:

- authorized access: `--expect-no-text "Không có quyền"`. A refusal renders the same heading and nav, so a screenshot alone cannot tell them apart;
- the action and the resulting state: use `--before --click` for a mutation; a single final frame is a state artifact, not action evidence;
- the command, its exit code, the artifact path, and the auth mode.

The handover to the operator is visual. CI uploads the final screen of every browser test as the `e2e-screenshots-<shard>` artifact on the PR (`AGENTS.md` `## Loop & Done`); point the operator at it. That final screen is a state artifact: for a mutation, attach the before/after pair or the second read-only view to the spec or the PR `## Evidence`. Use `snapshot` to inspect a screen while you work or to show one no spec reaches.

## What this does not prove

- one path, one role, one viewport. Not every entry point, every role, or every path;
- not a physical phone, a printer, or a Cloudflare deploy;
- not a formal invariant (TLA+) and not Lean;
- not the user's intent;
- `pnpm check` covers the deterministic gates (docs, policy, comments, architecture, typecheck, lint, build, unit tests), but not runtime behavior. Playwright covers only the specs that exist. `control-v3` renders at `1920x1080` desktop by default or `390x844` mobile with `--viewport mobile` (or custom `WxH`);
- no property-based UI testing, visual regression, or real-device accessibility audit.

## Cleanup

- Kill what you started, by job id or PID tree. On Windows: `taskkill /PID <pid> /T /F`. On POSIX: `kill -- -<pgid>`. Never kill by image name; the dev server, the e2e server, and the user's editor all run `node`.
- `pnpm test:e2e` stops its own server. It leaves `.cloudflare/state-e2e` on disk, which the next run wipes.
- Do not create a second state directory or a second dev server to look at the app.
- Leave `.audit/evidence/` and everything under it alone. Evidence outlives the teardown.

## Helpers

Signatures and behavior of the helpers are in [references/helpers.md](references/helpers.md). Fixture employees, the temporary password, and route aliases are in [references/fixtures.md](references/fixtures.md).

## Feature map

Read [docs/features/README.md](../../../docs/features/README.md) first for the map index. Then open the matching user-POV recipe in the same directory before driving any screen. Keep implementation internals (tables, column names, internal APIs, stage checklists) out of the feature map.

`docs/features/README.md` indexes every shipped flow with its entry route, spec, and drive command. That directory is the repo's maintained map (`AGENTS.md`, `## Boundaries`) and the only copy. Keep it current instead of forking it here.
