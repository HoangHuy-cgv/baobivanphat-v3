# T4 evidence — printed_film supplier kind (migration 0067)

Branch: `bench/arm-b-t4-migration-0067` · Base: `2cee928919e7bdf51c87ef84dbcf2ba5370d009a` (`bench/arm-a-t4-base`)

## What changed

- `drizzle/0067_supplier_printed_film_kind.sql` — rebuilds `partner` (same pattern as 0064, `print_tool` FK preserved) so `partner_kind_allowed` accepts `'printed_film'`; backfills `TRANG TÍN`, `KIẾN TÂM`, `TUỆ NHI`, and Bạch Sinh (name/`name_key` variants) to `printed_film`. `silk` stays sole-silk Thanh Tùng with `credit` lock unchanged; `material` untouched.
- Catalog model/schema: `SUPPLIER_KINDS` gains `printed_film`; partner input accepts it on its own payment mode.
- Purchase server validation: `order` origin accepts `printed_film` or `material` suppliers; `stock` origin accepts `material` only (`invalid_partner` otherwise).
- Purchase tabs route by kind: `Mua theo đơn` chips = `printed_film` (`TRANG TÍN`, `KIẾN TÂM`, `TUỆ NHI`, `BẠCH SINH`), `Mua vật tư kho` chips = `material`.
- Partner form: non-silk suppliers pick `NCC màng in` (`printed_film`) or `NCC vật tư` (`material`); an existing silk partner keeps the locked single `Cơ sở in lụa` option and locked `credit` term on edit.
- Glossary/supply/feature-map updated; labels regenerated (`supplier_kind/printed_film` = `NCC màng in`).

## Measured verification (2026-12-10, this worktree)

```text
pnpm exec vitest run tests/unit/printed-film-supplier-migration.test.ts tests/unit/d1-migrations.test.ts tests/unit/d1-migrate-production.test.ts src/modules/catalog/model/partner.test.ts src/modules/catalog/service/partners.test.ts src/modules/purchase/views/supplier-groups.test.ts src/modules/purchase/service/purchase.test.ts
 Test Files  7 passed (7)
      Tests  127 passed (127)
```

- Migration unit test: backfills the trio + Bạch Sinh, keeps `SUNGDO=material`, `ANH TÙNG=silk/credit`, customer `null`; accepts new `printed_film` inserts, rejects unknown kinds and non-credit silk.
- `pnpm check:fast` — all 11 gates pass (format, comments, architecture, labels, refusals, proof logs, features, typecheck, lint, dead code, build).
- Local D1 (`pnpm db:migrate` against the worktree dev server): `applied 0067_supplier_printed_film_kind.sql (19 statements)`, 68 applied, 0 pending; `control-v3 doctor` schema applied 68 / pending `[]`.
- E2E (`ALLOW_LOCAL_E2E=1 pnpm test:e2e tests/e2e/purchase-drawer-sync.spec.ts tests/e2e/purchase-validation.spec.ts`): 4 passed — drawer-sync proves the exact 4 `printed_film` chips in `Mua theo đơn` and the 7-chip `material` grid in `Mua vật tư kho`, PO create 201 with a printed-film supplier; unit purchase test proves `stock` + `printed_film` supplier is refused `invalid_partner` while `order` + `printed_film`/`material` creates succeed.

## Screenshots (Partner create drawer, supplier role, kind = NCC màng in)

- `partner-form-desktop.png` — desktop, driven with control-v3 (`--select create-partner-supplier-kind=printed_film`, `--expect-text "NCC màng in"` exit 0).
- `partner-form-mobile-390.png` — same drive at 390x844.
