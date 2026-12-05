# src/modules — one folder per business capability

Recon first: before editing, map the module read-only (feature map
`.agents/skills/verify-baobivanphat-v3/features/`, `docs/tech/module-spec.md`,
smallest covering files) as the root file requires. Never burn the editing
session reading the whole tree.

- Layout and import bans live in `docs/tech/module-spec.md`; follow them here.
- Service gates deny by default in every module (the money RBAC test scans all
  `*/service/` dirs); views reach labels only via `src/labels/index.ts`, never
  the `labels/labels.ts` table directly.
- Tests live in `tests/unit/` for model/service and `tests/e2e/` for screens.
- Run `pnpm exec vitest run tests/unit/<area>`, then
  `ALLOW_LOCAL_E2E=1 pnpm test:e2e <spec>` for each touched screen.
- Changing any file here without updating this file fails
  `scripts/check-area-docs.mjs`.
