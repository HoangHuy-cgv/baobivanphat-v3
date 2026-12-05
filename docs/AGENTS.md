# docs — the behaviour contract, not commentary

- `business/` owns the rules; `tech/` owns stack, module-spec and labels.
- Before changing a rule, read the owning document and its feature map row so the change stays grounded in the contract.
- Evidence belongs outside the repo (local artifacts or CI runs), not as committed `.log` files under `docs/proof/`.
- Keep docs free of external bot or retired workflow references; document only active repo scripts and GitHub/Cloudflare checks.
- A behaviour change updates its owning document in the same PR. A cleanup that only
  removes duplication, dead links, expired files, or stale vendored-skill references
  keeps every rule and still runs `node scripts/check.mjs --docs-only`.
- Run `node scripts/check.mjs --docs-only` for a docs-only change.
- Changing a rule file here without updating this file fails
  `scripts/check-area-docs.mjs`.
