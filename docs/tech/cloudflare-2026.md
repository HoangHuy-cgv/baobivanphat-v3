# Cloudflare platform, state at 2026-11-01

Reference for the operator and the agent. **This file is not a decision.** The stack belongs to the operator; this records what the
platform offers today, with dates, so the choice is not made from memory.

## What a new app should use today

| Layer | Product | Note |
| :--- | :--- | :--- |
| Compute | Workers + Static Assets | New full-stack apps go here; Pages still works but new features land on Workers |
| Framework | Vite plugin | Officially supports TanStack Start with SSR |
| Database | D1 | GA; 500 MB per database on Free, 10 GB on Paid and not raisable; 5 GB total on Free; single-threaded per database |
| Files | R2 | Unlimited storage per bucket, 5 TiB per object, no egress fee |
| Deferred work | Queues | `delaySeconds` up to 24 h, 100 retries, dead-letter queue |
| Multi-step jobs | Workflows | `step.sleep` up to 365 days |
| Scheduled | Cron Triggers | 15 minute wall time per run |
| Logs | Workers Logs + Issues | On by default for new Workers; OpenTelemetry export recommended |

## Facts that change a design

| Fact | Source | Date |
| :--- | :--- | :--- |
| Workers, not Pages, for new full-stack apps | developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/ | 2026-10-12 |
| D1 is GA; 500 MB per database on Free and 10 GB on Paid, and the 10 GB cannot be raised | developers.cloudflare.com/d1/platform/limits/ | 2026-10-30 |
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

## Free tier, the numbers that decide the stack

| Layer | Free plan | Enough for v3 |
| :--- | :--- | :--- |
| Workers | 100 000 requests/day, **10 ms CPU per invocation**, 64 MiB script | volume yes, server rendering no |
| Static Assets | free and unlimited; 20 000 files, 25 MiB each | yes, and it does not spend a Worker request |
| D1 | 5 GB total, **500 MB per database**, 5 M rows read/day, 100 000 rows written/day | writes yes; reads only with an index on every filter |
| R2 | 10 GB-month, 1 M Class A, 10 M Class B, egress free | yes, with a lifecycle rule on day one |
| Durable Objects | SQLite-backed only, 100 000 requests/day | not needed, D1 already serialises writes |
| Queues | 10 000 operations/day | not needed |
| Cron Triggers | 5 per account | yes, one nightly purge |
| Workflows | 100 000 requests/day, 3 000 steps/day | not needed |
| Hyperdrive | 100 000 queries/day, pools external Postgres | wrong tool for D1 |
| Access | 50 users, one-time PIN by **email** only | not the login |

Sources, all read 2026-11-02: Workers limits 2026-10-29; Static Assets billing 2026-04-23; D1 limits
2026-10-30; R2 pricing 2026-10-30; Workers pricing 2026-10-02; Workflows limits 2026-09-21; Access
one-time PIN 2026-08-31.

Two 2026 changes that matter: D1 free daily limits **fail hard** instead of throttling since 2026-09-01, and
D1 refuses a query result above 50 MB from 2026-11-04.

## Stack proposal, 2026-11-02

**Not a decision.** The operator owns the stack. This is the shape the free tier pays for, written down so the choice
is not made from memory.

One repository, two deploys:

```
app/   Vite + React + TypeScript, built to static files  -> Static Assets
api/   one Worker at /api/*                              -> D1, R2, one Cron
auth   better-auth phone-number plugin on D1
```

- **No server rendering on the free plan.** Cloudflare states that SSR and authentication typically cost
  10–20 ms CPU per request, against a 10 ms free ceiling. A prerendered shell plus a thin JSON API keeps
  every request inside the free plan.
- **D1 through Drizzle**, one database, one region. Every filtered column gets an index; a stock ledger of
  two years must never be read without one.
- **R2 for photos and design files**, with lifecycle rules: photos 60 days, design files 2 years.
- **better-auth 1.5** made D1 a first-class database and ships a phone-number plugin; Lucia is deprecated
  (March 2025) and Auth.js is now part of Better Auth. Lockout and the audit row stay v3 rules.
- No Queues, no Durable Objects, no Hyperdrive: nothing in the business rules is asynchronous at this size.

If server rendering is required later, the second option is the same code on Workers Paid (**5 USD/month**)
with the Cloudflare Vite plugin and React Router v8 SSR. That is a paid decision, not a free one.

Three risks, in order: the 10 ms CPU ceiling; D1 reads on an unindexed ledger; R2 passing 10 GB-month if the
lifecycle rules are missing.

## Open for the operator

- Whether D1 stays or Postgres via Hyperdrive becomes necessary. At 10 orders a day, D1 is not the
  constraint; the 10 GB cap matters only if photos were stored in the database, and they are in R2.
- Whether Queues are needed at all. Nothing in the business rules is asynchronous today except the
  technician notification, which may be a single outbound call.
- Region choice for D1. Single region is fine at this size; read replication is not needed.
