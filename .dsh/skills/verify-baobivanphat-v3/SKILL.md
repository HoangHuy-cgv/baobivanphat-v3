---
name: verify-baobivanphat-v3
description: "Launch, health-check, and drive the Bao Bi Van Phat v3 app (React on Cloudflare Workers via Vite) to prove a user-facing flow end to end with screenshots and ARIA evidence. Use when you must prove a change works in the real app, reproduce a UI or refusal bug, or answer what a screen actually does."
---

# Verify Bao Bi Van Phat v3

Office web app for a flexible-packaging factory: orders, buying, stock, production, delivery, money. Vietnamese labels, English codes. The surface a user touches is the browser UI at `http://localhost:5173`; every screen also talks to the worker API under `/api/*`. This skill drives the browser. A database-level question is answered by the screen that shows it, not by querying D1 directly.

Read `features/README.md` for the map, then the feature's recipe in `docs/features/`.

## Launch

Pick one mode. Both reach a usable state from an empty data directory.

### A. Flow proof: `pnpm test:e2e`

The default. It launches everything itself, so there is no separate launch step:

```powershell
pnpm test:e2e tests/e2e/sales.spec.ts -g "S1-S2-S8-S9"
```

`scripts/run-e2e.mjs` takes the first free port from `5175` up (`E2E_PORT` pins one; `5173` is refused on purpose), wipes and recreates `.cloudflare/state-e2e` (`CF_STATE_DIR` overrides), applies every `drizzle/*.sql` migration, runs Playwright against that server, then kills the server tree. Arguments after `pnpm test:e2e` go straight to `playwright test`.

Ready signal: `[e2e-server] ➜ Local: http://localhost:5175/`, then `e2e server http://localhost:5175 state .cloudflare/state-e2e`, then `db:migrate on DB-baobivanphat-v3: <n> applied`. The last line is `e2e done in <n>s exit <code>`; exit `0` is the only pass. A boot that never answers prints `e2e server did not answer at ... within 120s`.

### B. Interactive probe: you launch, you drive

For looking at a screen, clicking one control, or capturing a screenshot outside a spec. Start a disposable instance in its own state directory:

```powershell
$env:CF_STATE_DIR='.cloudflare/state-verify'
$env:E2E_BASE_URL='http://localhost:5176'
pnpm exec vite --port 5176 --strictPort
```

Run it as a managed background job. `E2E_BASE_URL` is not cosmetic: it becomes `BETTER_AUTH_URL`, so session cookies are issued for the origin you are about to drive. Then, from a second shell, migrate and seed:

```powershell
$env:DB_BASE_URL='http://localhost:5176'
node scripts/db-migrate.mjs
$key = (Select-String -Path .dev.vars -Pattern '^DEV_SEED_KEY=(.*)$').Matches[0].Groups[1].Value.Trim('"',"'")
Invoke-RestMethod -Method Post -Uri http://localhost:5176/api/dev/seed -Headers @{ 'x-seed-key' = $key }
$env:CONTROL_BASE_URL='http://localhost:5176'
node scripts/control-v3.mjs doctor
```

Readiness: `GET /api/access/me` answers `401` when the worker is up and you are anonymous. `db-migrate` exits `1` with `db:migrate cannot reach ...` if you call it too early. Seeding answers `{"created":5,"printToolsSeeded":3,...}` on a fresh directory; those 5 employees and 3 print tools are the fixture the specs assume.

Do not seed or wipe the `pnpm dev` instance on `5173`. Its state directory is `.cloudflare/state`, which currently carries an import marker, so `POST /api/dev/seed` answers `409 {"error":"real_data_present"}` — and a wipe there destroys data that is not reproducible. Drive `5173` read-only or not at all.

Teardown: kill the job or process tree you started. `pnpm test:e2e` cleans up its own child.

## Doctor

```powershell
node scripts/control-v3.mjs doctor
```

One JSON report, exit `0` only when `usable` is `true`:

- `url` — the instance it probed. Confirm it is the one you started before trusting anything else; a stale `CONTROL_BASE_URL` silently points the whole run at `5173`.
- `reachable` + `httpStatus` — port owned and `/api/access/me` answering (`401` anonymous, `200` signed in).
- `browser.available` — Chromium present. When `false`: `pnpm exec playwright install chromium`.

The doctor answers "is this instance worth driving", nothing more. It does not check migrations or seed data: a fresh instance passes and then refuses `POST /api/dev/session` with `dev_seed_missing`.

## Drive

Two first-party harnesses. Use the spec when a spec exists for the flow; use `control-v3` to look at a screen that has none.

### Playwright specs (`tests/e2e/`)

Eleven spec files. `tests/e2e/fixture.ts` exports `resetFixture(request)` (POST `/api/dev/seed` with the key from `.dev.vars`) and `establishSession(page, phone)`.

`establishSession` calls `POST /api/dev/session`, which mints a session without a password. That is a bypass, not a sign-in: prove sign-in, lockout, and first-password-change through `/sign-in` with the form, as `first-sign-in.spec.ts` and `sign-in-lockout.spec.ts` do. `POST /api/dev/session` answers `404 not_dev` outside `pnpm dev`.

### `scripts/control-v3.mjs`

```powershell
node scripts/control-v3.mjs open /sales --phone 0901000003
node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --click open-create-order
node scripts/control-v3.mjs open /sign-in --phone none --dry-run
```

- `open` prints `{route, url, screen}`; the screen name is the `main h1`, else the current nav item, else the document title. A screen name you did not expect means the route refused or redirected.
- `snapshot` writes a PNG and an ARIA JSON tree (route, url, screen, viewport, timestamp).
- `--phone none` skips the dev session, for anonymous screens. Default phone is `0901000003`.
- `--click <data-testid>` clicks `[data-testid="..."]` after the page settles, then waits for the resulting animations and network to go quiet before the artifact is written. Without that wait a drawer capture catches the slide-in mid-frame.
- `--dry-run` prints the plan without launching Chromium or writing files.

Fixture employees (temporary password `VanPhat!2026` until changed): `0901000001` Warehouse, `0901000002` Accountant, `0901000003` Director, `0901000004` Sales, `0901000005` Workshop manager. Route aliases: `sign-in`, `catalog`, `sales`, `money`, `purchase`, `production`, `inventory`, `me`.

Two behaviours of the dev build decide what a probe means:

- `app/main.tsx` calls `POST /api/dev/session` on every page load except `/sign-in`. A plain load of `/` is already signed in as `0901000003`; pass `--phone` explicitly whenever role matters.
- Role refusals are real screens (`screen-refusal`, `Không có quyền`), so a refusal can look like a working screen. Assert the heading, not just that the page rendered.

Stable handles: `data-testid` attributes (`open-create-order`, `sales-row`, `sales-confirm`, `catalog-tab-employee`, `sign-in-phone`, `employee-unlock`), Vietnamese accessible names, route paths. Never CSS classes, DOM position, or coordinates.

A fresh seed has 5 employees and 3 print tools and nothing else. Catalog journeys must create their customer, product, or material first; a sales-order journey needs an active customer and a product before the drawer has anything to select.

## Evidence

Write proof to `test-results/evidence/<feature>/`; `control-v3 snapshot` writes `test-results/evidence/control-v3/<slug>-<ISO stamp>.png|.json`. That tree survives e2e runs because Playwright's `outputDir` is `.audit/playwright`; do not point evidence at `.audit/`, and do not "clean up" `test-results/`.

What counts as proof:

- the real user path — the form, the click, the keyboard — not a direct API call that skips the screen;
- the action and the resulting state: the drawer that opened, the row that changed, not only the final screen;
- a mutation's second, read-only view of the stored value: reopen the row or drawer, or read the list row plus `Lịch sử sửa`;
- the command, its exit code, and the artifact path in the handover;
- every entry point the feature map lists — one convenient entry point is not coverage when the map names others.

`pnpm verify` (`scripts/verify-acceptance.mjs`) is an HTTP-level acceptance pass against `VERIFY_BASE_URL`: it seeds, signs three roles in, changes their passwords, locks an account, unlocks it, and restores. It is not read-only — only run it against an instance whose state you own.

What none of this sees: `pnpm check` proves types, lint and unit tests only, Playwright covers only the specs that exist, `control-v3` renders at 1280x720 desktop only, and nothing here drives a phone, a printer, or a Cloudflare deploy.

## Cleanup

- Kill what you started, by job id or PID tree (`taskkill /PID <pid> /T /F`). Never kill by image name — the dev server, the e2e server, and the user's own editor all run `node`.
- `pnpm test:e2e` stops its own server; it leaves `.cloudflare/state-e2e` on disk, which the next run wipes.
- `.cloudflare/state-verify` is yours to delete when the run is over.
- Leave `test-results/` and everything under it alone. Proof outlives the teardown.

## Helpers

| Helper | Invocation | What it does |
| :--- | :--- | :--- |
| `scripts/control-v3.mjs` | `node scripts/control-v3.mjs doctor\|open\|snapshot` | Probe, sign in as a phone, capture PNG + ARIA evidence |
| `scripts/run-e2e.mjs` | `pnpm test:e2e [spec] [-g <title>]` | Boot an isolated server, migrate, run Playwright, tear down |
| `scripts/db-migrate.mjs` | `node scripts/db-migrate.mjs` | Apply `drizzle/*.sql` to `DB_BASE_URL` through the local D1 explorer |
| `scripts/verify-acceptance.mjs` | `pnpm verify` | HTTP acceptance pass; mutates the instance it runs against |
| `tests/e2e/fixture.ts` | imported by specs | `resetFixture`, `establishSession` |

## Feature map

`features/README.md` indexes every shipped flow with its entry route, spec, drive command, and proof path. The prose recipe for each flow lives in `docs/features/` — that directory is the repo's maintained map (AGENTS.md §4) and the only copy; keep it current instead of forking it here.
