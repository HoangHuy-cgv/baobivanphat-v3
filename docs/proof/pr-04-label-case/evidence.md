# PR-04 evidence — sentence-case labels + untruncated search hints

Base: `main` @ 90f0005. Branch: `feat/label-case`. Head: see PR.

## What changed

- `src/modules/access/views/screens.css` — removed `text-transform: uppercase`
  from the global `.field__label` rule. Labels now print in the sentence case
  stored in `src/labels/labels.ts`. Brand wordmarks (`.sidebar__wordmark`,
  `.shell__topbar-wordmark`) keep uppercase — they are brand text, not labels.
- `src/modules/platform/public.css` — search input width 280px → 360px
  (base rule, brief lines 249-253). Two companion overrides of the same
  property in the same file also moved, or the widening never reaches
  desktop: the `min-width: 1280px` toolbar rule (`.catalog-search`
  `flex: 1 1 200px` → `flex: 1 1 360px`, floor kept at the original
  `min-width: 96px` — see the CI fix note below) and the
  `max-width: 1360px` rule (`width: 200px` → `360px`). Measured:
  with only the base change, the desktop screenshot still truncated the
  hint, because the ≥1280px rule sized the box from the percentage-width
  input's intrinsic width (~200px) and ignored `flex-basis`.

## Notes for reviewers

- PR-08 (#466) scoped `.quote-media-split .field__label { text-transform: none }`
  in sales.css. With the global uppercase gone that override is redundant
  but harmless; PR-08 keeps ownership of the quotation drawer. No PR-08
  files touched here, so no screens.css hunk conflict expected.
- Sign-in screen code untouched; its field labels inherit sentence case
  from the global `.field__label` rule (intended by the global change).
- Label wording unchanged — no `pnpm labels` regen needed; glossary
  untouched.

## Measured evidence (same surface, after)

Desktop (1920×1080, `--isolated`, control-v3 snapshot):

- `sales-search-desktop.png` — `/sales` list: search placeholder reads in
  full "Tìm khách hàng, thương hiệu, sản phẩm, mã" (was cut at
  "Tìm khách hàng, thương…" before).
- `sales-create-drawer-desktop.png` — create drawer (`sales-create-open`):
  field labels print sentence-case: "Khách hàng", "Khóa tệp thiết kế",
  "Ghi chú" (were uppercase via CSS before).

Local originals: `/tmp/out-baobivanphat-deslop-exec/pr-04/`
(sales-snapshot-desktop-2026-12-11T15-25-59-328Z.png,
sales-snapshot-desktop-2026-12-11T15-25-33-561Z.png, plus _.json/_.exit
sidecars and run logs).

## Tests

- `pnpm check:fast` — all steps pass (binding types, format, comments,
  architecture, labels, refusal codes, proof logs, features, typecheck,
  lint, dead code, build, secret scan, tla freshness, doc budget,
  scripts syntax).
- `pnpm vitest run tests/unit/control-v3-perf-labels.test.ts` — 18/18 pass.
- Targeted e2e after the CI fix below: `ALLOW_LOCAL_E2E=1 pnpm test:e2e --
tests/e2e/toolbar-single-row.spec.ts` — 1 passed (all 15 toolbar
  screens at 1280px, `/sales` first).

## Unverified / residual

- CI fix (measured): run 48813836089 `browser (3, 4)` failed
  `toolbar-single-row.spec.ts` on `/sales` at 1280px — toolbar overflow
  63px, caused by an initial `min-width: 340px` floor on the search box
  that blocked flex shrink. The floor is restored to the original
  `min-width: 96px` (preferred basis stays 360px, so wide desktops keep
  the untruncated hint; at exactly 1280px the box may shrink below
  360px to keep the single-row toolbar). The targeted spec then passes
  locally (see Tests). Desktop 1920px verified above.
- Other search hints (`stock_search`, `work_order_search`) are shorter
  than `search_hint` and share the widened input; not individually
  screenshotted (inferred from shared `.catalog-search__input`).
