# Bao Bì Vạn Phát v3

Index only. The compiler, ESLint, the architecture check, the tests and CI hold the
rules they can; this file holds the judgment they cannot, and points to the rest.

## Commands

- `node scripts/wt-start.mjs <branch> [--parallel]` - switch or create a worktree (reuses the warm `baobivanphat-v3-ui-hot` worktree by default, auto-syncs `.dev.vars` and deps). Use `--cleanup <branch>` after merge.
- `node scripts/pr-open.mjs --title ... --type ... --done-check ... --evidence ... [--before-after ...] [--draft] [--auto-merge]` - validate PR evidence locally against `scripts/check-pr-evidence.mjs` before creating or updating the PR.
- `pnpm check:fast` - local fast gate (static checks, typecheck, lint, build; skips full unit suite). Pair with targeted `pnpm exec vitest run <affected-files>` and targeted E2E (`ALLOW_LOCAL_E2E=1 pnpm test:e2e <spec>`) or `control-v3` during local iteration.
- `pnpm check` - every gate including the full unit suite; leave full `pnpm check` and the 4-shard `browser` E2E suite to GitHub CI unless changing shared infra/config. Use `node scripts/check.mjs --docs-only` for docs.
- `pnpm labels` - regenerate `src/labels/labels.ts` from `docs/business/glossary.md`.
- `node scripts/check-refusals.mjs` - refusal codes, their messages, and the shrinking untested list.
- `pnpm test:e2e <spec>` - one browser spec; on Linux it also needs `ALLOW_LOCAL_E2E=1`.
- `pnpm db:migrate` - apply `drizzle/*.sql` in order to the local dev database.
- `node scripts/control-v3.mjs doctor` - check the dev instance before driving the UI.
- `node scripts/control-v3.mjs snapshot|console|network-log --out <dir>` - runtime evidence.
- `node scripts/control-v3.mjs snapshot <route> --click|--fill|--select|--press ...` - drive a form with repeatable actions in command-line order.

## Boundaries

- Business rules come only from `docs/business/` and the feature map in `.agents/skills/verify-baobivanphat-v3/features/`; never invent a rule in code.
- A behavior change updates the document that owns that behavior.
- Never weaken an assertion or skip a check.
- `.cloudflare/state` holds imported real data; never wipe it. `.cloudflare/state-e2e` is disposable.
- Save real command output outside the repo (local artifacts or CI runs), never as committed `.log` files under `docs/proof/`. A summary is not a log.
- One job, one PR: behavior/test, its feature-map row and its BACKLOG row together; a standalone docs change is its own small PR.
- PR evidence names a real target: a local artifact/test path (`docs/proof/`, `tests/`, `.audit/`) or a same-repo CI run URL with its head SHA; exit codes alone are not proof.

## Pointers

- Business rules: `docs/business/`
- Feature map: `.agents/skills/verify-baobivanphat-v3/features/` (`@ID` tags left in tests are history)
- Labels: `docs/tech/labels.md`, `docs/business/glossary.md`
- UI and module boundaries: `docs/tech/module-spec.md`, `src/modules/platform/views/`
- Stack, limits, risks: `docs/tech/stack.md`
