# Wave 2 UI Anti-Slop — SUMMARY

CSS-only polish, zero DOM/class/testid changes. No workflow, data contract,
or selector touched.

## Removed

1. **Blue glow shadows on primary/pressed buttons** — `--shadow-primary`
   (`0 4px 12px rgba(37,99,235,.35)`) is now `none`; same glow deleted from
   pressed `.money-chip[...]` (x4) and `.option-btn--active` states.
   Buttons keep their flat blue/red fill, so affordance is unchanged.
2. **ALL CAPS micro-labels** — dropped `text-transform: uppercase` +
   `letter-spacing` from `.production-column__title` (board now reads
   "Lệnh sản xuất / Ghép màng / Cắt túi / Phụ kiện" in sentence case,
   matching the glossary labels), `.drawer-section__title`, and
   `.sales-details__title`.
3. **`transition: all`** (11 sites across platform/purchase/sales/money/
   catalog CSS) — replaced with explicit
   `background-color, border-color, color, box-shadow` transitions.
4. **Reduced motion** — added a global `prefers-reduced-motion: reduce`
   guard (transitions/animations collapse to 0.01ms).

## Deliberately kept

- Progress-track / toggle-pill `999px` radii: functional interactive states.
- Money KPI `aria-selected` amber border: functional filter selection.
- Drawer/modal depth shadows, focus rings: functional depth/a11y.
- `📷`/`✓` glyphs in sales copy: common VN business-app convention, and
  button text is asserted by E2E — not worth the churn.
- Mobile tables keep the existing horizontal-scroll pattern (shared
  table component); no responsive redesign in this wave.

## Proof

- `docs/proof/wave2-anti-slop/before/{home,sales,money,catalog,inventory,purchase,production}/`
  desktop PNG + ARIA JSON per screen (empty-state drive, `--allow-empty`).
- `docs/proof/wave2-anti-slop/after/...` — same 7 screens after the change.
- `docs/proof/wave2-anti-slop/after-mobile/...` — same 7 screens at 390x844.
- `pnpm check:fast` — all 12 gates pass.
- Local E2E (`ALLOW_LOCAL_E2E=1`): production-board (7) + money (part of 10
  with toolbar-single-row) + catalog-screen-access + ui-tbl-skip-meta +
  table-csv-export — 21 passed, 0 failed.

## No-doc reason

Pure visual polish; no behavior, rule, label, or screen structure changed,
so no `docs/business/`, feature-map, or BACKLOG update applies.
