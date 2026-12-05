# src/modules — one folder per business capability

- Feature specs live in `.agents/skills/verify-baobivanphat-v3/features/`; layout and import bans live in `docs/tech/module-spec.md`. Follow them here.
- Tests live in `tests/unit/` for model/service and `tests/e2e/` for screens.
- Run `pnpm exec vitest run tests/unit/<area>`, then
  `ALLOW_LOCAL_E2E=1 pnpm test:e2e <spec>` for each touched screen.
- Screen headers follow the `/sales` rule: the page `h1` stays `sr-only`
  (accessible name kept, see `tests/unit/ui-page-titles.test.ts`), tabs /
  filters / CTA sit on row 1, and tab labels carry no `(N)` badge counts.
- Changing any file here without updating this file fails
  `scripts/check-area-docs.mjs`.
