# Cloudflare platform, state at 2026-11-01

Reference for Bin. **This file is not a decision.** The stack is Bin's call; this records what the
platform offers today, with dates, so the choice is not made from memory.

## What a new app should use today

| Layer | Product | Note |
| :--- | :--- | :--- |
| Compute | Workers + Static Assets | New full-stack apps go here; Pages still works but new features land on Workers |
| Framework | Vite plugin | Officially supports TanStack Start with SSR |
| Database | D1 | GA; 10 GB hard cap per database, single-threaded per database |
| Files | R2 | Unlimited storage per bucket, 5 TiB per object, no egress fee |
| Deferred work | Queues | `delaySeconds` up to 24 h, 100 retries, dead-letter queue |
| Multi-step jobs | Workflows | `step.sleep` up to 365 days |
| Scheduled | Cron Triggers | 15 minute wall time per run |
| Logs | Workers Logs + Issues | On by default for new Workers; OpenTelemetry export recommended |

## Facts that change a design

| Fact | Source | Date |
| :--- | :--- | :--- |
| Workers, not Pages, for new full-stack apps | developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/ | 2026-10-12 |
| D1 is GA; 10 GB per database cannot be raised | developers.cloudflare.com/d1/platform/limits/ | 2026-10-30 |
| D1 is single-threaded per database; throughput is `1 / query duration` | same | 2026-10-30 |
| Queues `delaySeconds` 24 h, 100 retries, DLQ retention 14 days | developers.cloudflare.com/queues/platform/limits/ | 2026-10-30 |
| Workers Paid is 5 USD per month, 10 million requests | developers.cloudflare.com/workers/platform/pricing/ | 2026-10-02 |
| Access one-time PIN is **email only**; there is no phone-number login | developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/ | 2026-08-31 |
| `cf` CLI is beta and cannot stream logs or set a single secret; `wrangler` remains | developers.cloudflare.com/cf/wrangler/reference/ | 2026-09-29 |
| Vite plugin supports TanStack Start SSR | developers.cloudflare.com/workers/vite-plugin/ | 2026-10-18 |

## Two consequences for v3

**Login.** The documents fix sign-in as phone number plus password with lockout. Cloudflare Access
cannot do that: its one-time PIN goes to email. So authentication lives in the app, and Access is at most
a second gate in front of it, not the login itself.

**The `cf` claim in v2 is wrong.** v2 `AGENTS.md` says `cf` 1.0.0-beta.14 replaces deploy, migrations, and
secrets while `wrangler` stays for `tail` and `d1 export`. The official `cf` page (2026-09-29) says the
opposite about the gaps: `cf` cannot stream live logs and cannot set a single secret yet. Do not rewrite
deploy scripts to that model without checking the current `cf` reference first.

## Open for Bin

- Whether D1 stays or Postgres via Hyperdrive becomes necessary. At 10 orders a day, D1 is not the
  constraint; the 10 GB cap matters only if photos were stored in the database, and they are in R2.
- Whether Queues are needed at all. Nothing in the business rules is asynchronous today except the
  technician notification, which may be a single outbound call.
- Region choice for D1. Single region is fine at this size; read replication is not needed.
