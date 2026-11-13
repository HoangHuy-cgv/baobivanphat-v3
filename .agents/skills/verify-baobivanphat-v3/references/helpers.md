# Helpers

Read this when a helper's signature or exit behaviour matters. The procedure is in
[../SKILL.md](../SKILL.md); this page is reference only.

| Helper | Invocation | What it does |
| :--- | :--- | :--- |
| `scripts/control-v3.mjs` | `node scripts/control-v3.mjs doctor\|open\|snapshot\|console\|network-log\|maintain\|session` | Probe, sign in or export session state for a phone, audit console/network, capture PNG + ARIA evidence |
| `agent-browser` | `agent-browser --session v3 --state <session.json> open\|snapshot -i\|click\|fill\|screenshot` | Drive multi-step UI interactions using a persistent browser daemon and AI-friendly `@ref` handles across `Cursor`, `DSH`, `agy`, and CLI |
| `scripts/run-e2e.mjs` | `pnpm test:e2e [spec] [-g <title>]` | Boot an isolated server, migrate, run Playwright, tear down |
| `scripts/db-migrate.mjs` | `node scripts/db-migrate.mjs` | Apply `drizzle/*.sql` to `DB_BASE_URL` through the local D1 explorer |
| `scripts/verify-acceptance.mjs` | `pnpm verify` | HTTP acceptance pass; mutates the instance it runs against |
| `tests/e2e/fixture.ts` | imported by specs | `resetFixture`, `establishSession` |
