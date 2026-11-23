# Stack, chosen 2026-11-03

This file is the decision.
One repository, one Worker, one deploy. The SPA and `/api/*` share an origin, so there is no CORS and one
auth cookie.

## 1. Four-layer architecture (100% Cloudflare free tier)

```
app/            Vite + React + TypeScript, built to static files
api/            one Worker entry, routes under /api/*
src/modules/    the modules in [docs/tech/module-spec.md §2](module-spec.md#2-directory-layout--discovery)
```

The Worker serves the built SPA through Static Assets and handles `/api/*`. Static Assets are free and do
not spend a Worker request. No server rendering, no VPS, no Docker, no Redis, and no separate proxy server to maintain.

| Architecture Layer | Component | Choice (Cloudflare Free Tier) | Why (Musk First-Principles for a factory this size) |
| :--- | :--- | :--- | :--- |
| **1. Infrastructure** | Edge Gateway & Routing | Cloudflare Edge + Static Assets | Replaces Nginx/Traefik/Docker; routes static SPA free and `/api/*` to the Worker |
| **1. Infrastructure** | Relational Database | Cloudflare D1 (SQLite; free-tier limits in §3) | Replaces self-hosted PostgreSQL + Redis; zero maintenance, plenty of capacity for this factory |
| **1. Infrastructure** | Object Storage | Cloudflare R2 (bound as `MEDIA`; free-tier limits in §3) | Chosen for the return-photo upload that ships today, and for delivery photos (60-day lifecycle) and print design files (2-year lifecycle) so they never bloat the database. The bucket is `baobivanphat-v3-media` in `cloudflare.config.ts`; [FEATURES.md](../FEATURES.md) Z2 owns the status of the uploads that are not built. |
| **1. Infrastructure** | AI / Vector (Optional) | Cloudflare Workers AI + Vectorize | Ready on the same free account whenever AI features are needed |
| **2. Backend** | Compute & API Router | Cloudflare Workers (100k req/day) + Hono + TypeScript | Sub-10ms cold start; shares end-to-end TypeScript types with the UI (`tsc --noEmit`) |
| **2. Backend** | ORM & Migrations | Drizzle ORM (`drizzle-orm`, `drizzle-kit`) | Type-safe SQL for D1 and `better-auth` tables without heavy runtime overhead |
| **3. Frontend** | Internal Admin UI | React 19 + Vite SPA + React Router + plain CSS | Internal ERP needs no SEO/SSR; serves the desktop web screens for the five roles (`director`, `workshop_manager`, `accountant`, `sales`, `warehouse`) |
| **4. Security & Observability** | Auth, Edge Protection & Audit | Cloudflare WAF/DDoS + `better-auth` (phone + password lockout) + Workers Logs + D1 `change_log` & `sign_in_attempt` | Built-in bot/spam protection at Cloudflare Edge plus append-only business audit trail inside D1 |

| Layer | Choice |
| :--- | :--- |
| Compute | Cloudflare Workers + Static Assets |
| Database | D1, one database, one region |
| ORM and migrations | Drizzle, including the better-auth tables |
| Files | R2 bound as `MEDIA`: return photos today; delivery photos 60 days and design files 2 years are not built ([FEATURES.md](../FEATURES.md) Z2) |
| Auth | better-auth, phone number plus password, lockout in the app |
| UI | React, React Router data mode, plain CSS |
| API router | Hono |
| Package manager | pnpm 12.16.1, pinned in `package.json` |
| Deploy | `cf` CLI |
| Browser acceptance | Playwright Test (`tests/e2e/`), aligned with feature IDs in `docs/FEATURES.md` and the user recipes in `docs/features/` |

Rejected for now: Pages, SSR, Queues, Durable Objects, Hyperdrive, Tailwind, a component kit, or self-hosted VPS/Docker/Postgres/Redis. Add one only with a decision row that names the need.

## 1.1 Build-phase sign-in

While the app is being built, the sign-in wall is off: `cloudflare.config.ts` sets `DEV_AUTH_BYPASS` only for
the dev environment, and `POST /api/dev/session` opens a session with no password typed. Called with no body
it opens the director; called with a phone it opens that employee, refuses an inactive one, signs in with the
seed password, resets it only when it no longer matches, and always clears the forced change. Every other rule
still holds, so an anonymous API call is still refused: the bypass logs a real session in, it does not widen
an anonymous one. The browser specs open role sessions through `establishSession` in `tests/e2e/fixture.ts`
instead of typing the sign-in screens; only the first-sign-in and lockout specs type passwords, because they
own those flows.

`app/main.tsx` calls that route once before the router starts, and skips it on `/sign-in`, so the sign-in
screen stays usable for the browser specs. A production build carries no `DEV_AUTH_BYPASS`, so the route
answers 404, the call costs one request, and the wall returns with no code change. Bringing the wall back in
dev means setting that env entry to `undefined`.

`POST /api/dev/seed` clears the print tool table and writes three baseline rows, so a test run leaves the
screen with data in it instead of emptying it. The baseline lives in
`src/modules/catalog/service/reset.ts` and is the only fixture the seed invents.

## 2. Versions measured 2026-11-03

| Package or tool | Version | Source |
| :--- | :--- | :--- |
| Node | `>= 22.18`; 26.13.0 measured | `package.json` engines; `node --version` |
| pnpm | 12.16.1 | `pnpm --version` |
| npm | 11.20.0 | `npm --version`; bootstrap only, not the project manager |
| better-auth | 1.7.15 | npm registry `latest` |
| `@better-auth/drizzle-adapter` | 1.7.15 | npm registry `latest` |
| drizzle-orm | 0.45.4 | npm registry `latest` |
| drizzle-kit | 0.31.11 | npm registry `latest` |
| vite | 8.3.5 | npm registry `latest` |
| react | 19.3.1 | npm registry `latest` |
| react-router | 8.5.1 | npm registry `latest` |
| hono | 4.13.16 | npm registry `latest` |
| typescript | 7.0.2 | npm registry `latest` |
| cf | 1.0.0-beta.27 | npm registry `latest` |
| `@playwright/test` | 1.64.1 | npm registry `latest`, read 2026-11-03 |

Install with `pnpm install` and commit `pnpm-lock.yaml`. Pin the manager in `package.json` as
`"packageManager": "pnpm@12.16.1"`. Do not float a version; a bump is a decision row.
npm stays only as the bootstrap that installed pnpm, because Node 26 here has no Corepack.

Playwright 1.64.1 drives Chromium 1248, already in `%LOCALAPPDATA%\ms-playwright` on this machine
(measured 2026-11-03). A fresh machine runs `pnpm exec playwright install chromium` once; the download is
about 150 MB and is never committed.

Cloudflare Workers Builds supports pnpm and reads the same `packageManager` field; its build image defaults
to pnpm 9.10.0, so the pin is what keeps CI on 12.16.1
(<https://developers.cloudflare.com/workers/ci-cd/builds/build-image/>, updated 2026-10-29).

## 3. Free tier, the numbers that decide the shape

| Layer | Free plan | Consequence |
| :--- | :--- | :--- |
| Workers | 100 000 requests/day, 10 ms CPU each, 64 MiB script | no SSR; every request stays thin |
| Static Assets | free, 20 000 files | the SPA costs no Worker request |
| D1 | 500 MB per database, 5 GB total, 5 M rows read/day, 100 000 written/day | every filtered column needs an index |
| R2 | 10 GB-month, egress free (bound as `MEDIA`; [FEATURES.md](../FEATURES.md) Z2) | lifecycle rules before the delivery-photo and design-file uploads land |
| Cron | 5 triggers | one nightly purge |

Source: [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/),
[D1 limits](https://developers.cloudflare.com/d1/platform/limits/), and
[D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/),
read 2026-11-17. Re-read the limits page before promising a capacity.

## 4. Vendor skills

No vendor skill is installed. `skills-lock.json` is empty; that is the vendoring record
(`v3-drop-vendored-skill-2026-11-18`). The table lists official skills that were considered.

| Layer | Official skill | Installed | Use when |
| :--- | :--- | :--- | :--- |
| Cloudflare products | `cloudflare/skills` → `cloudflare` | no | not needed after the stack choice; 135 reference files for 26 products |
| Cloudflare CLI | `cloudflare/skills` → `cf-cli` | no | any `cf` command, sign-in, D1, R2, deploy |
| Worker code | `cloudflare/skills` → `workers-best-practices` | no | writing or reviewing Worker code |
| better-auth | `better-auth/skills` → `best-practices` | no | auth setup, plugins, sessions |
| better-auth security | `better-auth/skills` → `security` | no | rate limit, CSRF, cookies, audit |
| Drizzle | **no stable skill** | no | read the official docs; the skill ships only in the v1 beta line |
| React, Vite, React Router, Hono | **no vendor skill** | no | read the official doc; each has `llms.txt` where listed below |

Drizzle: `npx drizzle-kit skills` exists only in `drizzle-kit@rc` (v1 beta). The project stays on stable
0.45.4, so the skill is not installed; installing it would teach v1 commands to a v0 project. Revisit when
Drizzle v1 is stable.
better-auth phone login: no dedicated skill; use the official page
<https://better-auth.com/docs/plugins/phone-number> read 2026-11-03.

The repo-local skill is `.agents/skills/verify-baobivanphat-v3/`. `skills-lock.json` lists the
skills the skills tool installed, and it is empty.

## 5. Official documentation

Read the source, not memory. Start at the index for the layer.

| Layer | Index |
| :--- | :--- |
| Cloudflare | <https://developers.cloudflare.com/llms.txt> |
| Workers | <https://developers.cloudflare.com/workers/> |
| D1 | <https://developers.cloudflare.com/d1/> |
| R2 | <https://developers.cloudflare.com/r2/> |
| better-auth | <https://better-auth.com/llms.txt> (large; use the version index) |
| Drizzle | <https://orm.drizzle.team/llms.txt> |
| React | <https://react.dev/llms.txt> |
| Vite | <https://vite.dev/llms.txt> |
| Hono | <https://hono.dev/llms.txt> |
| React Router | <https://reactrouter.com/> (no `llms.txt` found on 2026-11-03) |

## 6. CLI

Cloudflare's official skill says: a new project uses `cf`, not Wrangler, and does not create a Wrangler
config. `cf` is beta (1.0.0-beta.27), installed as a devDependency, so `pnpm exec cf <command>` and `pnpm dev`
use it without a global install.

One command is still missing, and only it uses `npx wrangler`:

- live logs: `npx wrangler tail <worker>`

A Worker secret is not missing: `cf workers secrets update` sets one. Measured 2026-11-03 in the CLI's own
command index.

Use `cf cli search "<task>"` and `cf <command> --help` before writing a command. Do not translate a Wrangler
command from memory. Source: `cf-cli` skill, upstream 2026-10-31.

## 7. Risks, in order

1. **10 ms CPU.** No SSR and no heavy per-request work. Measure a cold request before adding middleware.
2. **D1 reads.** The stock ledger is the largest table. Every filter gets an index; a report without one is a
   defect, not a slow page.
3. **R2 lifecycle (when Z2 lands).** A missing rule would turn 60-day photos into a permanent bill. The binding is in `cloudflare.config.ts`; the lifecycle rules are not configured, and [FEATURES.md](../FEATURES.md) Z2 owns the status.
4. **`cf` beta.** A command can change. Preview with `--dry-run`; keep the exact command in the PR.
5. **pnpm build scripts.** pnpm may block a dependency's install script. Approve only the package that needs
   it; never allow all. A blocked native binary shows up as a build error, not an install warning.

## 8. Open

- Code checks: `pnpm check`, listed in [AGENTS.md](../../AGENTS.md#commands).
- Local D1 migrations: `pnpm db:migrate` (listed in [AGENTS.md](../../AGENTS.md#commands)) applies `drizzle/*.sql` through the dev server. The `.sql` files are hand-written and applied in file order; `drizzle/meta` snapshots are not kept, so `drizzle-kit generate` is not the path. `cf d1 migrations apply`
  needs a D1 database ID: it rejects a database name, a binding name, and the hashed filename of the local state
  (measured 2026-11-03). The row is in [decisions.tsv](../decisions.tsv).
- Production D1 migrations: the deploy job's `Migrate the production D1 database` step runs
  `node scripts/d1-migrate-production.mjs` after `cf build` and before `cf deploy`. It resolves the
  `baobivanphat-v3` database ID with `cf d1 list --name`, prints whether `d1_migrations` exists and what it
  holds, the pending list from `cf d1 migrations list <id> --dir drizzle`, and the data preconditions in
  `scripts/lib/d1-migrations.mjs` for pending risky files. It fails before applying when the bookkeeping
  table is missing while application tables exist, a pending file is not newer than the last applied one, or
  a precondition fails. Otherwise it runs `cf d1 migrations apply <id> --dir drizzle` and prints
  `pending after apply:` which must be empty. The job needs only `CLOUDFLARE_API_TOKEN` and
  `CLOUDFLARE_ACCOUNT_ID` from the production environment. The row is in [decisions.tsv](../decisions.tsv).
- `cf` 1.0.0-beta.27 is installed as a devDependency and runs through pnpm; it is not on PATH, so run
  `pnpm exec cf <command>` or a package script instead of `cf`.
