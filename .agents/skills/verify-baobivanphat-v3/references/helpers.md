# Helpers

Read this when a helper's signature or exit behaviour matters. The procedure is in
[../SKILL.md](../SKILL.md); this page is reference only.

| Helper | Invocation | What it does |
| :--- | :--- | :--- |
| `scripts/control-v3.mjs` | `node scripts/control-v3.mjs doctor\|open\|snapshot\|console\|network-log\|maintain\|labels\|measure\|session` | Probe, sign in or export session state, audit console/network, compare nav labels, time interactions, capture PNG + ARIA evidence |
| `agent-browser` | `agent-browser --session v3 --state <session.json> open\|snapshot -i\|click\|fill\|screenshot` | Exploration and interactive debugging only; final evidence is a spec or `control-v3` artifact |
| `scripts/run-e2e.mjs` | `pnpm test:e2e [spec] [-g <title>]` | Boot an isolated server, migrate, run Playwright, tear down |
| `scripts/db-migrate.mjs` | `node scripts/db-migrate.mjs` | Apply `drizzle/*.sql` to `DB_BASE_URL` through the local D1 explorer |
| `tests/e2e/fixture.ts` | imported by specs | `resetFixture`, `establishSession`; pageerror, HTTP 5xx and console.error fail the test automatically |

## `control-v3` options that change the evidence

| Option | Effect |
| :--- | :--- |
| `--expect-screen <name>` | Exit `1` when the landed screen name differs; the run still writes its JSON and `.exit` |
| `--expect-heading <text>` | Exit `1` when the `main h1` differs |
| `--expect-text <text>` | Exit `1` when the rendered body does not contain the text |
| `--expect-no-text <text>` | Exit `1` when the body contains the text; use it to reject a refusal alert such as `Không có quyền` |
| `--before` | With `--click`, write `<stem>.before.png` before the click; the report carries `beforePng` |
| `--phone none` | Anonymous run; the report records `auth: anonymous` instead of `dev-session` |

A body containing `Không có quyền` fails by default. Pass `--expect-text "Không có quyền"` when the refusal is the behavior under test.

`auth: dev-session` means the run minted a session through `POST /api/dev/session`. It is not proof of sign-in or role authorization.
