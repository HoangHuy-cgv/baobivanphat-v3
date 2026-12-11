# Helpers

Read this when a helper's signature or exit behaviour matters. The procedure is in
[../SKILL.md](../SKILL.md); this page is reference only. This is the single docs copy
of the `control-v3` flags; `SKILL.md` does not repeat them. Canonical text:
`node scripts/control-v3.mjs --help` — if this page and `--help` disagree, `--help` wins.

| Helper                   | Invocation                                                                                                     | What it does                                                                                                                      |
| :----------------------- | :------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/control-v3.mjs` | `node scripts/control-v3.mjs doctor\|open\|snapshot\|console\|network-log\|maintain\|labels\|measure\|session` | Probe, sign in or export session state, audit console/network, compare nav labels, time interactions, capture PNG + ARIA evidence |
| `agent-browser`          | `agent-browser --session v3 --state <session.json> open\|snapshot -i\|click\|fill\|screenshot`                 | Exploration and interactive debugging only; final evidence is a spec or `control-v3` artifact                                     |
| `scripts/run-e2e.mjs`    | `pnpm test:e2e [spec] [-g <title>]`                                                                            | Boot an isolated server, migrate, run Playwright, tear down                                                                       |
| `scripts/db-migrate.mjs` | `node scripts/db-migrate.mjs`                                                                                  | Apply `drizzle/*.sql` to `DB_BASE_URL` through the local D1 explorer                                                              |
| `tests/e2e/fixture.ts`   | imported by specs                                                                                              | `resetFixture`, `establishSession`; pageerror, HTTP 5xx and console.error fail the test automatically                             |

## `control-v3` options that change the evidence

| Option                                       | Effect                                                                                                              |
| :------------------------------------------- | :------------------------------------------------------------------------------------------------------------------ |
| `--expect-screen <name>`                     | Exit `1` when the landed screen name differs; the run still writes its JSON and `.exit`                             |
| `--expect-heading <text>`                    | Exit `1` when the `main h1` differs                                                                                 |
| `--expect-text <text>`                       | Exit `1` when the rendered body does not contain the text                                                           |
| `--expect-no-text <text>`                    | Exit `1` when the body contains the text; use it to reject a refusal alert such as `Không có quyền`                 |
| `--before`                                   | With `--click`, write `<stem>.before.png` before the click; the report carries `beforePng`                          |
| `--phone <phone>`                            | Dev-session phone (default `0901000003`); `none` = anonymous (`auth: anonymous`)                                    |
| `--allow-empty`                              | Permit `Chưa có dữ liệu` screens on unpopulated routes; interactive drives skip the guard                           |
| `--isolated`                                 | Boot ephemeral Vite/D1 on a per-run `state-control-<runId>` dir, migrate, auto-seed, tear down (note below)         |
| `--fresh`                                    | Wipe the run's `state-control-<runId>` dir before boot (implies `--isolated`)                                       |
| `--base-url <url>`                           | Target a running app URL explicitly instead of `:5173` or isolated auto-boot                                        |
| Form verbs                                   | Repeatable drive actions in command-line order; full signatures in note below                                       |
| `--viewport <preset\|WxH>`                   | Browser viewport (`desktop` = `1920x1080` default, or custom `WxH`)                                                 |
| `--out <dir>`                                | Evidence dir (default `.audit/evidence/control-v3`); which commands write files in note below                       |
| `--dry-run`                                  | Print plan/expectation/paths as JSON; no Chromium, no writes                                                        |
| `--interactions <list>`, `--repetitions <n>` | `measure` only: pick from `sales-confirm,production-board`; repetitions ≥ 20                                        |
| `--simulate-mismatch <route>`                | `labels` only: fault one declared label in the harness only, to prove the non-zero exit; never touches product code |

- Form verbs are repeatable, apply in command-line order, and settle before the next step (signatures: `--help`). `--click` takes a testid only — never CSS, DOM position, or coordinates; `--click-role`, `--fill-label`, and bare `--select` + `--option` match by accessible name, label, or visible option text, so they survive reseeds.
- `--out <dir>` resolves at the repo root (default `.audit/evidence/control-v3`). `snapshot`/`console`/`network-log`/`labels`/`measure`/`session` write `<stem>.json` + `<stem>.exit` (+ `.png` for `snapshot`), including failed runs; a rerun adds a stem. `open`/`maintain` write no evidence files.
- `--isolated` boots on a per-run `.cloudflare/state-control-<runId>` dir (`CONTROL_RUN_ID`/`RUN_ID`, else per-process id), migrates, auto-seeds `0901000003`, and removes the dir on exit; it never touches `.cloudflare/state` or `state-e2e`, and auto-boots when `:5173` is down with no base URL set.

A body containing `Không có quyền` fails by default. Pass `--expect-text "Không có quyền"` when the refusal is the behavior under test.

`auth: dev-session` means the run minted a session through `POST /api/dev/session`. It is not proof of sign-in or role authorization.
