# docs — the behaviour contract, not commentary

Recon first: before changing a rule, read the owning document plus its feature
map row read-only (scoped brief to a separate bot/thread for large maps), and
name the exact lines that justify the change.

- `business/` owns the rules; `tech/` owns stack, module-spec and labels;
  `proof/` holds committed check outputs, never prose.
- A behaviour change updates its owning document in the same PR.
- `docs/proof/` additions need no instruction update; other `docs/` changes do.
- Run `node scripts/check.mjs --docs-only` for a docs-only change.
- Changing a rule file here without updating this file fails
  `scripts/check-area-docs.mjs`.
