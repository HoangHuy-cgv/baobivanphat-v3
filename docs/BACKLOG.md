# Backlog

Open work only. Done work lives in git. No business question is open: the two that were open are answered
in [decisions.tsv](decisions.tsv) on 2026-11-03.

## 1. Agent work (no operator answer)

| # | Item | Next step |
| :--- | :--- | :--- |
| B3 | CI on GitHub Actions | One workflow with two jobs. Job one installs Vale, lychee and qsv and runs `pnpm check`. Job two installs Chromium and runs `pnpm test:e2e` against a dev server, using the two repository secrets `BETTER_AUTH_SECRET` and `DEV_SEED_KEY`. Done when the first run on GitHub is green, not when the file exists |
| D4 | Phone screens | Draft `docs/business/phone.md` from [roles.md §3](business/roles.md#3-screen-access) and [flow.md](business/flow.md); the operator reviews |
| D5 | Glossary coverage pass | [glossary.md](business/glossary.md) has 18 sections and 249 rows. Add a row for every term used in the docs, or a decision that it needs none |
| D7 | Director unlock control | The button needs a screen, and its screen does not exist yet: only the `access` and `platform` modules have views (`HomePage`, `InventoryPage`, `SignInPage`, `ShellLayout`). [roles.md §3](business/roles.md#3-screen-access) gives unlock to `catalog`. Either put the button on the existing home page, or build it together with the catalog module |

## 2. Needs the operator

| # | Item | Why it is here |
| :--- | :--- | :--- |
| B5 | Run the v2 data migration | The map is written: [v2-to-v3.md](migration/v2-to-v3.md) and `v2-columns.tsv`. Running it needs read access to the v2 database |
| B12 | `cf d1 migrations apply` replaces `pnpm db:migrate` | `cf` needs a D1 database ID and rejects a name, a binding name, and the hashed filename of the local state (measured 2026-11-03). Creating the database needs account access |
