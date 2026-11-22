# Bao Bì Vạn Phát v3

Index only. Enforced rules live in code, linters, and `docs/tech/gates.md` (checked by `scripts/check-policy.mjs`).

## Commands

- `pnpm check` — deterministic local gate (docs, policy, comments, architecture, typecheck, lint, build, unit tests).
- `pnpm test:e2e [spec]` — browser suite (CI runs on non-docs PRs; run a single spec locally only to reproduce a CI failure).
- `pnpm db:migrate` — apply `drizzle/*.sql` in order to local dev DB.
- `node scripts/control-v3.mjs doctor` — verify dev instance before driving UI.
- `node scripts/control-v3.mjs snapshot|console|network-log --out <dir>` — runtime evidence artifacts.

## Boundaries (non-static guardrails)

- Business rules come only from `docs/business/` and `docs/decisions.tsv`; never invent rules in code, and escalate missing fields.
- Fix only after reproducing a failure (local logs or CI artifact); never patch blindly on non-repro CI runs.
- Behavior or UI changes must update their owning doc (`docs/business/`, `docs/designs/ui-contract.md`, `docs/FEATURES.md`).
- Mandatory UI laws in `docs/designs/ui-contract.md` apply including indirect aliases (not caught statically).
- `../baobivanphat-v1-audit/` is layout reference only; never reuse code. Local `.cloudflare/state` data is disposable.
- Never weaken assertions, skip checks, or write unaccented Vietnamese in code, docs, or commits.

## Loop & Done

- PRs merge via `scripts/merge-when-green.mjs` (CI is the merge gate). A local commit on one disk is not Done; CI green + `e2e-screenshots-<shard>` is the record.

## Pointers (read on demand)

- Gates & CI rules: `docs/tech/gates.md`
- Mandatory UI laws & Drawer rules: `docs/designs/ui-contract.md`
- Feature map & specs: `docs/FEATURES.md`, `docs/features/`
- Business rules & decisions: `docs/business/`, `docs/decisions.tsv`
