# Proof: Wave 1 — formatter gate + Node 24 pin (zero behavior change)

Branch `wave1-format-node-pin` on `main` (`d0db5b2`).

## What changed

- Formatter: `prettier@3.10.2` (exact pin, devDependency, zero runtime impact).
  Defaults only (`.prettierrc.json` = `{}`); `.prettierignore` covers build
  output, `pnpm-lock.yaml`, binary assets, and the generated
  `src/labels/labels.ts` (its layout stays owned by `gen-labels --check`).
- Gate: `format` step (`prettier --check .`) is now the first step of
  `node scripts/check.mjs`, so `pnpm check`, `pnpm check:fast`, and CI all
  enforce it. New scripts: `pnpm format` (write), `pnpm format:check`.
- Whole tree formatted in the same branch: 525 files, mechanical rewrap only.
- Node pin: `engines: "24"`, new `.nvmrc` (`24`), CI `setup-node` 26 → 24 in
  both `check` and `browser` jobs. Local toolchain runs v24.23.0, so local
  `pnpm check` and CI now share one major.

## Why this shape (overkill check for an internal web app)

- Prettier over ESLint-stylistic/dprint: one tiny dep, no install scripts
  (fits the `stack.md` minimal-toolchain rule; dprint needs a post-install
  binary download), deterministic defaults, no config to bikeshed.
- Node 24 over 26: local dev machine already runs v24.23.0 and Node 24 is
  LTS — pinning 26 would force every dev machine to upgrade for zero app
  benefit. `@types/node@26` stays (types-only, no runtime effect).
- TLA/TLC and any further standardization are intentionally out of scope.

## Verification (local, Node v24.23.0)

- `pnpm check` → all 11 steps pass (format, comments, architecture, labels,
  refusal codes, features, binding types, typecheck, lint, build,
  129 files / 1175 unit tests), exit 0, ~80 s.
- `git diff --stat`: 525 files changed; no logic edits — only whitespace /
  line-wrap moves plus the 6 config/gate files above.
- UI render proof (whitespace-only, no pixel change): `/sales` driven on the
  formatted tree via `control-v3 snapshot --isolated` —
  `sales-desktop.png` (desktop) and `sales-mobile-390.png` (390px) in this
  folder. The screen renders normally after the reprint.
