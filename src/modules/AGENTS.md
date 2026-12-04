# src/modules — one folder per business capability

Recon first: before editing, map the module read-only (feature map
`.agents/skills/verify-baobivanphat-v3/features/`, `docs/tech/module-spec.md`,
smallest covering files) through a scoped read-only brief to a separate
bot/thread, and bring back a compact summary. Never burn the editing session
reading the whole tree.

- Layout per module: `model/` pure domain, `service/` I/O, `views/` shallow
  JSX, `public.ts`/`public.css` the only cross-module contract.
- Never import across modules except through another module's `public.ts`
  (`check-architecture.mjs` enforces an acyclic DAG); `views/` takes no
  DB/service imports.
- Tests live in `tests/unit/` for model/service and `tests/e2e/` for screens.
- Run `pnpm exec vitest run tests/unit/<area>`, then
  `ALLOW_LOCAL_E2E=1 pnpm test:e2e <spec>` for each touched screen.
- Changing any file here without updating this file fails
  `scripts/check-area-docs.mjs`.
