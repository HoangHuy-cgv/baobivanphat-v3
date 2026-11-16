---
name: verify-baobivanphat-v3
description: "Launch, health-check, and drive the Bao Bì Vạn Phát v3 app (React on Cloudflare Workers via Vite) to prove a user-facing flow end to end with screenshots and ARIA evidence. Use when you must prove a change works in the real app, reproduce a UI or refusal bug, or answer what a screen actually does."
---

# Verify Bao Bì Vạn Phát v3

Office web app for a flexible-packaging factory: orders, buying, stock, production, delivery, money. Vietnamese labels, English codes. The surface a user touches is the browser UI at `http://localhost:5173`; every screen also talks to the worker API under `/api/*`. This skill drives the browser. A database-level question is answered by the screen that shows it, not by querying D1 directly.

Read `docs/features/README.md` for the map, then the feature's recipe in the same directory.

## Launch

The app the operator opens is `http://localhost:5173`. If nothing answers there, start `pnpm dev` and wait. Port, seeding, and state rules are owned by `AGENTS.md` §1 and apply to every drive below.

```powershell
pnpm dev
node scripts/control-v3.mjs doctor
```

Readiness: `GET /api/access/me` answers `401` when the worker is up and you are anonymous. `doctor` exits `0` only when `usable` is `true` and `url` is `http://localhost:5173`.

`POST /api/dev/seed` on this instance answers `409 {"error":"real_data_present"}`. A wipe of `.cloudflare/state` destroys imported data that is not reproducible.

### Flow proof: `pnpm test:e2e`

It wipes and recreates `.cloudflare/state-e2e`, applies every `drizzle/*.sql` migration, runs Playwright, then kills the server it started. Do not start that server yourself and do not leave it running. Arguments after `pnpm test:e2e` go straight to `playwright test`.

```powershell
pnpm test:e2e tests/e2e/sales.spec.ts -g "S1-S2-S8-S9"
```

Ready signal: the log line `e2e server http://localhost:<port> state .cloudflare/state-e2e`, then `db:migrate on DB-baobivanphat-v3: <n> applied`. The last line is `e2e done in <n>s exit <code>`; exit `0` is the only pass. A boot that never answers prints `e2e server did not answer at ... within 120s`.

The changed-path loop is scoped by screen directory. `pnpm test:e2e:changed` reads `docs/tech/e2e-scope.tsv` and runs only the specs a change inside one screen directory selects, so a job that touches a single screen does not pay for the whole suite. It runs the full suite when the change touches a module-level file, a file shared by several screens, `app/`, `api/`, `src/labels/`, `tests/e2e/fixture.ts`, a build or test config, `package.json`, `drizzle/`, `scripts/`, or any path with no row, and it runs nothing when the change is only under `docs/` or `tests/unit/`. `pnpm test:e2e` without a flag stays the full suite and remains the release proof.

`pnpm verify` seeds and changes passwords; it is not how you look at the app.

## Doctor

```powershell
node scripts/control-v3.mjs doctor
```

One JSON report, exit `0` only when `usable` is `true`:

- `url`: the instance it probed. For a look at the app this is `http://localhost:5173`. A set `CONTROL_BASE_URL` means the doctor is pointed at some other server, so unset it.
- `reachable` + `httpStatus`: port owned and `/api/access/me` answering (`401` anonymous, `200` signed in).
- `browser.available`: Chromium present. When it is `false`, run `pnpm exec playwright install chromium`.
- `schema`: `databaseId`, how many files in `drizzle/` are applied, and `pending`. A non-empty `pending` means the code reads columns the database never grew, so every screen on them answers `500` while `reachable` stays `true`. The fix is named in the failure: `node scripts/db-migrate.mjs`. An instance with no local database reports `databaseId: null` and is not judged.
- `schema.missing`: `table.column` for every column `src/modules/*/schema.ts` reads and the running database lacks; a non-empty list also fails the doctor, and `db:migrate` cannot fix it, because a migration already marked applied adds no column.

The doctor answers "is this instance worth driving". It does not check seed data: a fresh instance passes and then refuses `POST /api/dev/session` with `dev_seed_missing`.

## Drive

Three complementary ways to verify, usable from any AI runtime (`Cursor`, `DSH`, `agy`, CLI). Use the Playwright spec when an automated E2E spec owns the regression; use `control-v3` for health gates and single-screen captures; use `agent-browser` for interactive multi-step exploration, role handoffs, and visual debugging.

### Playwright specs (`tests/e2e/`)

Spec files under `tests/e2e/` cover auth, catalog masters, quotations (`Xin giá`), and sales orders (`Đơn hàng`). `tests/e2e/fixture.ts` exports `resetFixture(request)` (POST `/api/dev/seed` with the key from `.dev.vars`) and `establishSession(page, phone)`.

`establishSession` calls `POST /api/dev/session`, which mints a session without a password. That is a bypass, not a sign-in: prove sign-in, lockout, and first-password-change through `/sign-in` with the form, as `first-sign-in.spec.ts` and `sign-in-lockout.spec.ts` do. `POST /api/dev/session` answers `404 not_dev` outside `pnpm dev`.

### `scripts/control-v3.mjs` (Health, audit & session bootstrap)

```powershell
node scripts/control-v3.mjs open /sales --phone 0901000003
node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --click sales-create-open
node scripts/control-v3.mjs session --phone 0901000004
node scripts/control-v3.mjs open /sign-in --phone none --dry-run
```

- `open` prints `{route, url, screen}`; the screen name is the `main h1`, else the current nav item, else the document title. A screen name you did not expect means the route refused or redirected.
- `snapshot` writes a PNG and an ARIA JSON tree (route, url, screen, viewport, timestamp), plus the run's `.stderr` and `.exit`.
- `session` calls `POST /api/dev/session` for `--phone` and writes Playwright/agent-browser `storageState` JSON to `<--out>/session-<phone>[-<viewport>]-<stamp>.json` (default `--out` is `.audit/evidence/control-v3`). Pair it with `agent-browser --state` so multi-step sessions run as the right role cleanly.
- `--out <dir>` is a directory for `snapshot`, `console`, `network-log`, and `session`; a relative path resolves at the repo root. Every run writes `<stem>.json`, `<stem>.stderr`, and `<stem>.exit`, plus `<stem>.png` for `snapshot`, including a run that fails. The stem is `<slug>-<command>[-<viewport>]-<stamp>` (`session-<phone>[-<viewport>]-<stamp>` for `session`), it is printed on stdout, and a rerun adds a stem instead of overwriting one.
- Run the command and read `<stem>.exit`: nothing writes that file by hand, so a `.exit` of `1` is the process's own code and a `.stderr` that names the failure is the real stream. A screen that decodes wrongly writes its `DecodeError` into `<stem>.json`, which is why the JSON stands alone without the terminal.
- `--phone none` skips the dev session, for anonymous screens. Default phone is `0901000003`.
- `--click <data-testid>` clicks `[data-testid="..."]` after the page settles, then waits for the resulting animations and network to go quiet before the artifact is written. Without that wait a drawer capture catches the slide-in mid-frame.
- `--dry-run` prints the plan and every path it would write without launching Chromium or writing files.
- `--viewport <preset|WxH>` sets the browser viewport (`desktop` = `1920x1080` default, `mobile` = `390x844`, or custom `WxH`).
- `console <route>` prints the console messages and page errors the screen logged, and exits `1` on any error. A correct screenshot is not a correct screen.
- `network-log <route>` prints every request that failed or answered `400` or worse, and exits `1` on any. A server that answers `200` with wrong rows leaves this command at `0`: the decode failure shows up in `console` and in the JSON, not here.

### `agent-browser` (Multi-step interactive CLI for AI runtimes)

Use Vercel's `agent-browser` (`npm install -g agent-browser`, first-time `agent-browser install`) whenever you need multi-step forms, role switching, DOM ref interactions (`@e1`), or interactive debugging against `http://localhost:5173`. Always close sessions cleanly (`agent-browser close --all`) when finished.

```powershell
node scripts/control-v3.mjs session --phone 0901000004
agent-browser --session v3 --state .audit/evidence/control-v3/session-0901000004.json set viewport 1920 1080
agent-browser --session v3 open http://localhost:5173/quotations
agent-browser --session v3 snapshot -i
agent-browser --session v3 click @e12
agent-browser --session v3 screenshot .audit/evidence/control-v3/quote-step.png
agent-browser --session v3 errors
agent-browser --session v3 close --all
```

To inspect `agent-browser`'s full interactive workflow patterns and flags in any runtime, run `agent-browser skills get core`. On a role switch inside the same flow, mint the next role's state via `control-v3.mjs session --phone <next>` and run `agent-browser --session v3 state load <path>`, or use one `--session` per role (`--session sales`, `--session qlsx`).

Fixture employees, their temporary password, and route aliases: [references/fixtures.md](references/fixtures.md).

Two behaviours of the dev build decide what a probe means:

- `app/main.tsx` calls `POST /api/dev/session` on every page load except `/sign-in`. A plain load of `/` is already signed in as `0901000003`; pass `--phone` explicitly whenever role matters.
- Role refusals are real screens (`screen-refusal`, `Không có quyền`), so a refusal can look like a working screen. Assert the heading, not just that the page rendered.

Stable handles: `data-testid` attributes (`quote-create-open`, `sales-create-open`, `sales-confirm`, `catalog-tab-employee`, `sign-in-phone`, `employee-unlock`), Vietnamese accessible names, route paths. Never CSS classes, DOM position, or coordinates.

A fresh seed has 5 employees and 3 print tools and nothing else. Catalog journeys must create their customer, product, or material first; a sales-order journey needs an active customer and a product before the drawer has anything to select.

## Maintain

`node scripts/control-v3.mjs maintain` signs in, reads the sidebar, and opens every screen that sidebar offers plus `/sign-in`. It prints the screen each one lands on, the label the sidebar promised (`declared`), and whether the two agree. Each result carries `screenSource`: `heading`, `nav`, or `title`. A `title` fallback means the route refused or its loader failed, so the command exits `1`. A run that discovers no screen at all also fails, because a pass that drove nothing is worse than no pass.

The list is discovered, never written down: a screen the app does not offer cannot appear here, and a screen it starts offering appears on the next run.

Run it before a driving session, and again after a module lands. It is the daily pass the map cannot do on its own.

## Evidence

Write proof to `.audit/evidence/<feature>/`. `control-v3 snapshot` writes `.audit/evidence/control-v3/<slug>-snapshot[-<viewport>]-<stamp>.png|.json`, beside the run's `.stderr` and `.exit`; pass `--out <dir>` to collect a proof under `.audit/evidence/<feature>/` instead. That tree survives e2e runs because Playwright's `outputDir` is `.audit/playwright`. Do not point evidence at `test-results/`, which `scripts/check-evidence-path.mjs` rejects, and do not "clean up" `.audit/evidence/`.

What counts as proof:

- the real user path: the form, the click, the keyboard. Not a direct API call that skips the screen;
- the action and the resulting state: the drawer that opened and the row that changed, not only the final screen;
- a mutation's second, read-only view of the stored value: reopen the row or drawer, or read the list row plus `Lịch sử sửa`;
- the command, its exit code, and the artifact path in the handover;
- every entry point the feature map lists. One convenient entry point is not coverage when the map names others.

The handover to the operator is visual. Capture every screen the change touches with `snapshot`, keep the PNG under `.audit/evidence/<feature>/`, and attach it in the reply with one line per image, in Vietnamese: which screen this is, what it shows now, and what still does not work. The operator reads the picture, not the diff.

`pnpm verify` (`scripts/verify-acceptance.mjs`) is an HTTP-level acceptance pass against `VERIFY_BASE_URL`. It seeds, signs three roles in, changes their passwords, locks an account, unlocks it, and restores. It writes to the instance it runs against, so run it only on one whose state you own.

What none of this sees: `pnpm check` proves types, lint and unit tests only. Playwright covers only the specs that exist. `control-v3` renders at 1920x1080 desktop by default or 390x844 mobile with `--viewport mobile` (or custom `WxH`). Nothing here drives a physical phone, a printer, or a Cloudflare deploy.

## Cleanup

- Kill what you started, by job id or PID tree (`taskkill /PID <pid> /T /F`). Never kill by image name. The dev server, the e2e server, and the user's own editor all run `node`.
- `pnpm test:e2e` stops its own server. It leaves `.cloudflare/state-e2e` on disk, which the next run wipes.
- Do not create a second state directory or a second dev server to look at the app.
- Leave `.audit/evidence/` and everything under it alone. Proof outlives the teardown.

## Helpers

Signatures and behavior of the five helpers are in [references/helpers.md](references/helpers.md). Read it when a flag or an exit code matters. The commands above are all a routine proof needs.

## Feature map

Read [docs/features/README.md](../../../docs/features/README.md) first for the map index. Then open the matching User-POV feature recipe in the same directory before driving any screen. Keep implementation internals (tables, column names, internal APIs, stage checklists) out of the feature map.

`docs/features/README.md` indexes every shipped flow with its entry route, spec, drive command, and proof path. That directory is the repo's maintained map (AGENTS.md §4) and the only copy. Keep it current instead of forking it here.
