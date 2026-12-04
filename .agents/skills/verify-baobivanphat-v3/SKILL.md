---
name: verify-baobivanphat-v3
description: "Launch, health-check, and drive the Bao Bì Vạn Phát v3 app (React on Cloudflare Workers via Vite) to verify a user-facing path with reproducible evidence: screenshots, ARIA, exit codes, and optional before/after pairs. Use when you must verify a change in the real app, reproduce a UI or refusal bug, or answer what a screen actually does."
---

# Verify Bao Bì Vạn Phát v3

Office web app for a flexible-packaging factory: orders, buying, stock, production, delivery, money. Vietnamese labels, English codes. The surface a user touches is the browser UI at `http://localhost:5173`; every screen also talks to the worker API under `/api/*`. This skill drives the browser and verifies **one executed user path**.

Read `features/README.md` for the map. Each screen file names the exact `control-v3` command that drives it.

## Where this sits

| Layer | Owns | Here |
| :--- | :--- | :--- |
| Static | `pnpm check`, every step in `scripts/check.mjs` | CI owns it; this skill does not re-run it |
| Runtime | One user path, role, viewport, and its artifacts | This skill |

A passing screen proves one executed path. It is not a proof of every entry point, and a screenshot is not a proof of intent.

## Preconditions

The app the operator opens is `http://localhost:5173`. Port, seeding, and state rules are owned by `AGENTS.md` (`## Commands`) and apply to every drive below.

```powershell
pnpm dev
node scripts/control-v3.mjs doctor
```

Readiness: `GET /api/access/me` answers `401` when the worker is up and you are anonymous. `doctor` exits `0` only when `usable` is `true`. Its default `url` is `http://localhost:5173`; `CONTROL_BASE_URL` or `VERIFY_BASE_URL` can select another running instance.

`POST /api/dev/seed` answers `409 {"error":"real_data_present"}` on a database that carries the import marker, `404` when `DEV_SEED_KEY` is unset, and reseeds only when the `x-seed-key` header matches. A wipe of `.cloudflare/state` destroys imported data that is not reproducible. `pnpm test:e2e` uses its own `.cloudflare/state-e2e`; it never touches `.cloudflare/state`.

## Evidence paths

Two evidence paths, one explorer:

| Path | Use | Record |
| :--- | :--- | :--- |
| Playwright spec (`tests/e2e/`) | A regression that CI owns | CI result plus uploaded screenshots |
| `control-v3` | Health, one screen, one role, console/network audit | `.json`, `.exit`, `.png` under `.audit/` |
| `agent-browser` | Interactive exploration, role handoff, visual debugging | No exit/JSON contract; not final evidence |

## Flow evidence: `pnpm test:e2e`

It wipes and recreates `.cloudflare/state-e2e`, applies every `drizzle/*.sql` migration, runs Playwright, then kills the server it started. Do not start that server yourself and do not leave it running. Arguments after `pnpm test:e2e` go straight to `playwright test`.

CI runs the suite on a pull request that touches app code, and that run is the record. Before pushing a change that alters a flow, run the one spec that asserts it locally, with its tag, so a broken assertion costs a minute instead of a CI round trip:

```powershell
pnpm test:e2e tests/e2e/sales.spec.ts -g "@S1"
```

Do not run the whole suite locally. A change that touches only `docs/`, `.github/`, `*.md`, `scripts/`, or a package script does not start the suite in CI.

Ready signal: the log line `e2e server http://127.0.0.1:<port> state <repo>/.cloudflare/state-e2e`, then `db:migrate on <database-id>: <n> applied`. The last line is `e2e done in <n>s exit <code>`; exit `0` is the only pass. A boot that never answers prints `e2e server did not answer at ... within 120s`.

Specs import `tests/e2e/fixture.ts`, which fails the test automatically on `pageerror`, HTTP 5xx, or `console.error`; do not add a duplicate guard or suppress it.

`establishSession` calls `POST /api/dev/session`, which mints a session without a password. That is a bypass, not a sign-in: prove sign-in, lockout, and first-password-change through `/sign-in` with the form, as `first-sign-in.spec.ts` and `sign-in-lockout.spec.ts` do. `POST /api/dev/session` answers `404 not_dev` outside `pnpm dev`.

## Single-screen evidence: `control-v3`

```powershell
node scripts/control-v3.mjs open /sales --phone 0901000003 --expect-screen "Đơn hàng" --expect-no-text "Không có quyền"
node scripts/control-v3.mjs open /sign-in --phone none --expect-heading "Đăng nhập"
node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --expect-screen "Đơn hàng" --expect-no-text "Không có quyền" --click sales-create-open --before
node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --expect-screen "Đơn hàng" --click sales-create-open --fill sales-brand-input="An Nhiên" --press Enter --before
node scripts/control-v3.mjs console /sales --phone 0901000003 --expect-screen "Đơn hàng"
node scripts/control-v3.mjs network-log /sales --phone 0901000003
node scripts/control-v3.mjs session --phone 0901000004
```

- A Driving bullet is a runnable script: its command runs as written, in map order, on a fresh dev instance (`pnpm dev` plus seed), with no hidden steps — a click, fill, select, or press the command does not name did not happen.
- Form verbs apply in command-line order: repeatable `--click <testid>`, `--click-role <role>` with `--name <text>`, `--fill <testid=value>`, `--fill-label <label=value>`, `--select <testid=value>` or bare `--select <testid>` with `--option <text>`, `--press <key>` on the focused element. Prefer role plus accessible name, field label, and visible option text — they survive reseeds; testid clicks stay for controls with no stable name. `--before` captures before the first action and the snapshot lands after the last one; expectations retry briefly after actions, then fail.
- When the harness cannot drive a step, mark the bullet `verified-unreachable` and name the blocking condition as `Missing: ...`. A guess is not evidence.

- `open` prints `{route, url, screen, screenSource, heading, auth}`. `--expect-screen` and `--expect-heading` exit `1` when the landing screen or the `main h1` differs. Use `--expect-screen` by default; most hubs identify through the current nav item, not a `main h1`.
- A role refusal can keep the same heading and nav and add an alert `Không có quyền`. `--expect-heading` alone will not catch it. A run that lands on `Không có quyền` fails by default; pass `--expect-text "Không có quyền"` only when the refusal is the behavior under test. Prove authorized access with `--expect-no-text "Không có quyền"`. `--expect-text` and `--expect-no-text` read the rendered body text.
- `snapshot` writes a PNG and an ARIA JSON tree (route, url, screen, source, heading, auth, viewport, timestamp), plus the run's `.exit`. `--before` adds `<stem>.before.png` before the first action, so a mutation has a before/after pair. `--fill`, `--select`, and `--press` drive form fields and keys in order; every one of them settles before the next.
- `console` prints the console messages and page errors the screen logged, and exits `1` on any error. A correct screenshot is not a correct screen.
- `network-log` prints every request that failed or answered `400` or worse, and exits `1` on any. A server that answers `200` with wrong rows leaves this command at `0`: the decode failure shows up in `console` and in the JSON, not here.
- `auth` is `dev-session` when `control-v3` minted a session, `anonymous` for `--phone none`. A `dev-session` artifact cannot prove sign-in or role authorization; prove those through `/sign-in`.
- `--out <dir>` collects a proof under `.audit/evidence/<feature>/`; a relative path resolves at the repo root. Every `snapshot`, `console`, `network-log`, and `session` run writes `<stem>.json` and `<stem>.exit`, plus `<stem>.png` for `snapshot`, including a run that fails. `open` and `maintain` print JSON but write no evidence files. A rerun adds a stem instead of overwriting one.
- `--phone none` skips the dev session, for anonymous screens. Default phone is `0901000003`.
- `--click <data-testid>` clicks `[data-testid="..."]` after the page settles, then waits for animations and network to go quiet. `--click` takes a testid only; never CSS, DOM position, or coordinates.
- `--viewport <preset|WxH>` sets the browser viewport (`desktop` = `1920x1080`, or a custom `WxH`).
- `--dry-run` prints the plan, the expectation, and every path it would write without launching Chromium or writing files.

### `maintain`

`node scripts/control-v3.mjs maintain` signs in, reads the sidebar, and opens `/`, every screen that sidebar offers, and `/sign-in`. The sidebar entries are discovered at runtime; `/` and `/sign-in` are fixed anchors. It prints the screen each one lands on and the label the sidebar promised (`declared`). Each result carries `screenSource`: `heading`, `nav`, or `title`. A `title` fallback means the route refused or its loader failed, so the command exits `1`. A run that discovers no screen at all also fails, because a pass that drove nothing is worse than no pass.

`maintain` checks reachability and reports sidebar labels beside landed screens. It does not fail on a label mismatch, and it does not prove feature-map drift, business behavior, or a multi-step flow. It writes no evidence files, so redirect its JSON and record the exit code when the run is part of a handover.

### `labels`

`node scripts/control-v3.mjs labels` opens every sidebar destination and compares its declared label to the landed screen and the main heading. It exits `1` on a mismatch, so a renamed screen cannot drift from its navigation label, and it writes `<stem>.json` plus `<stem>.exit` under `--out`. The JSON names the WCAG 2.2 criteria the check covers (3.2.3 Consistent Navigation, 3.2.4 Consistent Identification, 2.4.6 Headings and Labels, 4.1.2 Name, Role, Value) and keeps label wording guidance (short, clear, no vague verbs) as an advisory note, not an assertion. `/` and `/sign-in` carry no sidebar label and are reported as not checked. `--simulate-mismatch <route>` faults one label in the harness only, to prove the non-zero exit without touching product code.

### `measure`

`node scripts/control-v3.mjs measure` times one interaction at a time over at least 20 repetitions on seeded data and reports p50/p75 in ms: `sales-confirm` (click Chốt đơn to the Đã chốt pill) and `production-board` (open /production to the visible board), picked with `--interactions`. Bands follow the published INP bars (good <= 200 ms, needs improvement <= 500 ms, poor above); only a sample past 1000 ms with no visible progress state, or past 10 s, fails the run. The command creates its own draft orders through the API, so run it on disposable seeded state (re-seed first: the stock-product uniqueness rejects a second setup on the same database), never on the imported dev database. It writes `<stem>.json` plus `<stem>.exit` under `--out`. Lab numbers from one PC, not field data: bands categorize, only the NN/g limits gate.

### Exploration only: `agent-browser`

Use Vercel's `agent-browser` for multi-step forms, role switching, or DOM ref debugging. It writes no `.exit`/JSON contract, so its screenshots are not final evidence. Mint a dev session with `session --phone <phone>`, load the state, and close sessions cleanly (`agent-browser close --all`). Final evidence must be a spec or a `control-v3` artifact.

## Evidence

An evidence pair names the command, its exit code, and the artifact path, and pairs the action with the state it produced. A final frame alone is a state artifact, not action evidence.

Write evidence to `.audit/evidence/<feature>/`. `snapshot` writes `.audit/evidence/control-v3/<slug>-snapshot[-<viewport>]-<stamp>.png|.json`, beside `.exit`; pass `--out` to collect under `.audit/evidence/<feature>/`. That tree survives e2e runs because Playwright's `outputDir` is `.audit/playwright`. `.audit/` is gitignored, so a local path is not portable; hand over the CI artifact or the exact file paths.

Tool-specific evidence:

- authorized access: `--expect-no-text "Không có quyền"`. A refusal renders the same heading and nav, so a screenshot alone cannot tell them apart;
- the action and the resulting state: use `--before --click` for a mutation; a single final frame is a state artifact, not action evidence;
- the command, its exit code, the artifact path, and the auth mode.

The handover to the operator is visual. CI uploads screenshots of failing browser tests as the `e2e-screenshots-<shard>` artifact on the PR (`AGENTS.md` `## Loop & Done`); point the operator at it when a browser test fails. A screenshot is a state artifact. For a mutation, attach the before/after pair or the second read-only view to the spec or the PR `## Evidence`. Use `snapshot` to inspect a screen while you work or to show one no spec reaches.

## Handover to someone who does not read code

The last message and the PR body carry the confirmed done-check and one artifact:

1. `Điều kiện đúng đã chốt:` the done-check Huy confirmed in the brief.
2. `Bằng chứng:` the command and exit code, plus the screenshot or video, attached to the OpenBot reply with `openbot.attach_files_to_response`.

For an interaction change, add the before/after image. A reader who cannot read code must be able to answer yes or no from those two lines and the artifact.

## What this does not prove

- one path, one role, one viewport. Not every entry point, every role, or every path;
- not a physical phone, a printer, or a Cloudflare deploy;
- not a formal invariant and not Lean;
- not the user's intent;
- `pnpm check` covers the deterministic gates `scripts/check.mjs` lists, but not runtime behavior. Playwright covers only the specs that exist. `control-v3` renders at `1920x1080` by default, or a custom `WxH`;
- no property-based UI testing, visual regression, or real-device accessibility audit.

## Cleanup

- Kill what you started, by job id or PID tree. On Windows: `taskkill /PID <pid> /T /F`. On POSIX: `kill -- -<pgid>`. Never kill by image name; the dev server, the e2e server, and the user's editor all run `node`.
- `pnpm test:e2e` stops its own server. It leaves `.cloudflare/state-e2e` on disk, which the next run wipes.
- Do not create a second state directory or a second dev server to look at the app.
- Leave `.audit/evidence/` and everything under it alone. Evidence outlives the teardown.

## Helpers

Signatures and behavior of the helpers are in [references/helpers.md](references/helpers.md). Fixture employees, the temporary password, and route aliases are in [references/fixtures.md](references/fixtures.md). Seed the sales-journey fixture (reseed plus material, postpaid partner, priced product, BOM) with exactly one command: `DEV_SEED_KEY="$(grep DEV_SEED_KEY .dev.vars | cut -d= -f2)" node .agents/skills/verify-baobivanphat-v3/scripts/fixture-sales.mjs`.

## Feature map

Read [features/README.md](features/README.md) before driving any screen. Each screen file names the doc that owns the rule and the exact command that drives it. Work without a passing spec lives in `docs/BACKLOG.md`. Keep implementation internals (tables, column names, internal APIs, stage checklists) out of the map.
