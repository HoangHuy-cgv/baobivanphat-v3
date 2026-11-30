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
| **1. Infrastructure** | Object Storage | Cloudflare R2 (bound as `MEDIA`; free-tier limits in §3) | Chosen for the return-photo and delivery-photo uploads that ship today, so photos never bloat the database. Delivery photos carry a 90-day lifecycle on `delivery-photo-*` objects; print design files have no upload path yet (the order stores only a key), so no lifecycle rule applies to them. The bucket is `baobivanphat-v3-media` in `cloudflare.config.ts`. |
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
| Files | R2 bound as `MEDIA`: return photos and delivery photos ship today (delivery photos expire after 90 days); design files store only a key, with no upload path yet |
| Auth | better-auth, phone number plus password, lockout in the app |
| UI | React, React Router data mode, plain CSS |
| API router | Hono |
| Package manager | pnpm 12.16.1, pinned in `package.json` |
| Deploy | `cf` CLI |
| Browser acceptance | Playwright Test (`tests/e2e/`), aligned with the feature IDs in `docs/FEATURES.md` |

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

`POST /api/dev/seed` lives in `src/modules/fixture/routes.ts`. It clears the product and print-tool masters,
then writes the three baseline print tools from `src/modules/catalog/service/reset.ts`. It clears supplier
documents, cash voucher lines and vouchers, transfers, film sales, month closes, stock adjustments, blowing
output, minimum-stock rows, and the stock ledger. Cash lines are deleted before their vouchers. The ledger
and output resets drop only their no-delete triggers inside one atomic batch and recreate those triggers
before returning, so normal app paths stay append-only. Without the reset, a document from one spec changes
the next spec's payable, account, stock, or month-lock state. `api/dev-seed.test.ts` classifies every migrated
table as reset-owned or deliberately preserved, so a new table needs an explicit owner.

## 2. Versions

Read the pinned versions from `package.json` and `pnpm-lock.yaml`; do not restate them here. The
toolchain measured on 2026-11-03 is Node 26.13.0 and pnpm 12.16.1.

Install with `pnpm install` and commit `pnpm-lock.yaml`. Pin the manager in `package.json` as
`"packageManager": "pnpm@12.16.1"`. A major or architecture bump is a decision row; a patch or minor
bump is not. npm stays only as the bootstrap that installed pnpm, because Node 26 here has no Corepack.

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
| R2 | 10 GB-month, egress free (bound as `MEDIA`) | `delivery-photo-*` objects expire after 90 days; design files have no upload path to bill |
| Cron | 5 triggers | one nightly purge |

Source: [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/),
[D1 limits](https://developers.cloudflare.com/d1/platform/limits/), and
[D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/),
read 2026-11-17. Re-read the limits page before promising a capacity.

## 4. Vendor skills

No vendor skill is installed. `skills-lock.json` is empty; that is the vendoring record.

Drizzle: `npx drizzle-kit skills` exists only in `drizzle-kit@rc` (v1 beta). The project stays on the
stable Drizzle line, so the skill is not installed; installing it would teach v1 commands to a v0
project. Revisit when Drizzle v1 is stable.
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
3. **R2 lifecycle.** `delivery-photo-*` objects expire after 90 days (Huy locked 90, not 60). Design files have no upload path yet: an order stores only `design_file_key`, so no lifecycle rule applies until one lands. The binding is in `cloudflare.config.ts`.
4. **`cf` beta.** A command can change. Preview with `--dry-run`; keep the exact command in the PR.
5. **pnpm build scripts.** pnpm may block a dependency's install script. Approve only the package that needs
   it; never allow all. A blocked native binary shows up as a build error, not an install warning.

## 8. Open

- CI runs on GitHub-hosted `ubuntu-latest`; no workflow reads `CI_RUNNER` (removed in PR #197).
- On main pushes, `scope` runs first and checks whether the SHA belongs to a merged PR. A merged PR skips `check` and browser with no GitHub `deploy` job; Cloudflare Workers Builds triggers on the main push. A direct push runs `check` and the scoped browser job. A manual dispatch runs `check` and the browser suite in one job. Workflow-only changes stay in the push filter so the post-merge classification is visible.
- Code checks: `pnpm check`, listed in [AGENTS.md](../../AGENTS.md#commands).
- Local D1 migrations: `pnpm db:migrate` (listed in [AGENTS.md](../../AGENTS.md#commands)) applies `drizzle/*.sql` through the dev server. The `.sql` files are hand-written and applied in file order; `drizzle/meta` snapshots are not kept, so `drizzle-kit generate` is not the path. `cf d1 migrations apply`
  needs a D1 database ID: it rejects a database name, a binding name, and the hashed filename of the local state
  (measured 2026-11-03). The row is in [decisions.tsv](../decisions.tsv).
- Production D1 migrations: Cloudflare Workers Builds runs
  `node scripts/d1-migrate-production.mjs` in `bash scripts/cloudflare/build-production.sh` after the D1 bookmark and before `cf build`. It resolves the
  `baobivanphat-v3` database ID with `cf d1 list --name`, prints whether `d1_migrations` exists and what it
  holds, the pending list from `cf d1 migrations list <id> --dir drizzle`, and the data preconditions in
  `scripts/lib/d1-migrations.mjs` for pending risky files. It fails before applying when the bookkeeping
  table is missing while application tables exist, a pending file is not newer than the last applied one, or
  a precondition fails. Otherwise it runs `cf d1 migrations apply <id> --dir drizzle` and prints
  `pending after apply:` which must be empty. The build needs only `CLOUDFLARE_API_TOKEN` and
  `CLOUDFLARE_ACCOUNT_ID` from the production environment. The row is in [decisions.tsv](../decisions.tsv).
- `cf` 1.0.0-beta.27 is installed as a devDependency and runs through pnpm; it is not on PATH, so run
  `pnpm exec cf <command>` or a package script instead of `cf`.
