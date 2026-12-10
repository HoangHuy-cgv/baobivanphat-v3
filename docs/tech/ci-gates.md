# CI gates and `main` protection

Verified 2026-12-08 with `gh api repos/HoangHuy-cgv/baobivanphat-v3/rulesets/28334062`.
Re-verify with that call before promising anything about merge safety.

## Ruleset `protect-main`

- Target: `~DEFAULT_BRANCH` (follows the default branch), enforcement `active`.
- `deletion` and `non_fast_forward` are refused.
- `pull_request`: squash merges only, no required reviewers, no code-owner review.
- `required_status_checks` (non-strict, run on the PR head, not the merged tip):
  `check`, `scope`, `policy`, `evidence`, `browser_gate`. Every one must be green.
- `bypass_actors: []` — nobody bypasses, not even admins. A red gate means fix
  the PR, never force-push to `main`.

## What each gate proves

| Check          | Answers                                                                                                                                                                                                                                                                         |
| :------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `scope`        | Which suites the diff needs: `browser` on app changes, `ui` on view changes, `docs-only` when every path is markdown.                                                                                                                                                           |
| `check`        | Static gates plus `pnpm check` (or the three doc checks for docs-only).                                                                                                                                                                                                         |
| `policy`       | Refuses a direct code push to `main` with no merged PR behind it.                                                                                                                                                                                                               |
| `evidence`     | Runs `scripts/check-pr-evidence.mjs`: the confirmed done-check, the job type, one real artifact target, and — when `src/`, `api/`, or `app/` move — a `docs/business/`, feature-map, or `docs/BACKLOG.md` touch, or a validated `- No-doc: <lý do>` line (see the PR template). |
| `browser_gate` | Carries the browser verdict under one fixed name so a skipped matrix still reads as a pass and a failed shard still fails.                                                                                                                                                      |

## Scheduled and coverage gates

- `check` also runs `scripts/check-secrets.mjs`, `scripts/check-tla-freshness.mjs`, and vitest coverage thresholds from `vitest.config.ts`.
- `.github/workflows/tla.yml` (weekly + manual) runs guarded TLC configs; it is not a PR gate.
- Playwright `mobile-390` project runs `tests/e2e/mobile-smoke.spec.ts`.

## For agents

The merge loop (one job one PR, doc touch, validated body) lives in `AGENTS.md`; this file owns only the gate list above.

- Never push to `main`, never `--no-verify`, never ask Sếp to bypass a gate.
