# PR-00 evidence — gemini-frontend-design skill vendored verbatim

Branch: `feat/skill-gemini-frontend-design` · base `main` @ `90f0005` · non-UI (no screen or behavior change).

## Changed files

- `.agents/skills/gemini-frontend-design/SKILL.md` — vendored upstream skill, byte-verbatim (15982 B).
- `.prettierignore` — exempt the vendored file from the formatter (see below).
- `docs/proof/gemini-frontend-design/evidence.md` — this evidence summary. Real command logs stay outside the repo.

## Provenance (upstream, fetched 2026-12-11 Asia/Saigon)

- Source: `google-gemini/demolab` → `skills/gemini-frontend-design/SKILL.md`, main HEAD `482f4ef68d6faf4daca4443aca7a63d073f8f21d`.
- Blob SHA: `a9dbdc92e08e7ba7dfba3f5cc00b077bf662e357`; license Apache-2.0 (frontmatter).
- Bytes: 15982. SHA256: `ddb259be8994bd83beaac0c70eaa0d199175c4b54e4200bed5b82c0ec1614e23`.

## Measured verification (same surface, worktree `baobivanphat-v3-skill-gemini-frontend-design`)

Byte identity across the fetched source, the repo copy, and the local install (`~/.config/opencode/skills/gemini-frontend-design/SKILL.md`) — all three 15982 B with the SHA256 above; `cmp` reports identical for both copies. After the local install, OpenCode lists the `gemini-frontend-design` skill as available.

Commands run in the worktree:

```text
node scripts/check-features.mjs
pnpm check:fast
```

Results: `check-features` pass ("map shape holds"); `check:fast` pass, 16/16 steps (binding types, format, comments, architecture, labels, refusal codes, proof logs, features, typecheck, lint, dead code, build, secret scan, tla freshness, doc budget, scripts syntax). Full logs: `/tmp/out-baobivanphat-deslop-exec/pr-00/`.

## Formatter exemption

The verbatim upstream file fails `prettier --check` (measured on the fetched source). Reformatting would break the byte-verbatim requirement, so `.prettierignore` exempts `.agents/skills/gemini-frontend-design/SKILL.md` — the same pattern already used for `src/labels/labels.ts`. The `format` step of `check:fast` (directory scan) passes with the exemption in place.

## Notes

- The skill is a design standard for UI audits; it changes no runtime behavior and needs no feature-map entry.
- `.cloudflare/state` in the main checkout was not touched; all gate runs happened in the parallel worktree.
