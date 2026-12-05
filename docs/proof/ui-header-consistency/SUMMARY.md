# UI header consistency — proof summary

Branch `feat/ui-header-consistency` from `main` @ `bde015e0`.
Rule applied (matches `/sales` on main): no visible page title (`h1.page__title.sr-only`,
a11y name kept so `ui-page-titles` gate still passes), tabs/filters/CTA on row 1,
no `(N)` tab badge counts. KPI cards (`/money`, `/blowing`) and Kanban (`/production`)
kept. `/inventory` → `Giao hàng` untouched.

## Files changed (10, exact `git diff main...HEAD --name-status`)

- `M .agents/skills/verify-baobivanphat-v3/features/blowing.md` — recipes describe the strip-less documents layout (no memo assertions).
- `A docs/proof/ui-header-consistency/SUMMARY.md` — this file.
- `M src/modules/AGENTS.md` — records the `/sales` header rule for screens.
- `M src/modules/catalog/views/CatalogPage.tsx` — h1 → `sr-only`.
- `M src/modules/money/views/BlowingPage.tsx` — h1 → `sr-only`; month `<select>` (testid `blowing-month` kept) moved into the actions/tools group on both modes; cash header split into left status chips + right tools; documents debt memo strip removed (loader still computes totals).
- `M src/modules/money/views/MoneyPage.tsx` — h1 → `sr-only` (KPI cards untouched).
- `M src/modules/money/views/money.css` — adds `.money-filter__tabs`; drops unused `.blowing-debt-memo`.
- `M src/modules/purchase/public.css` — `.page--purchase` drops extra `padding: 16px 24px`, `gap: 12px` → `8px`.
- `M src/modules/purchase/views/PurchasePage.tsx` — h1 → `sr-only`.
- `M src/modules/sales/views/QuotationFrame.tsx` — h1 → `sr-only`; tab labels no longer render `({counts[item.id]})`; removed now-unused `counts` computation.
- `/production` already `sr-only` on main — no edit. `/inventory` not edited.

## Static + unit (local, measured — no raw log committed; authoritative proof is the CI run below)

- `node scripts/check.mjs --fast` → all 10 steps pass (comments, architecture, labels,
  refusal codes, area docs, features, binding types, typecheck, lint, build).
- `pnpm exec vitest run tests/unit/ui-page-titles.test.ts` → 9 tests pass.

## Targeted e2e (local, measured — no raw logs committed; exit 0 each)

- `quotations.spec.ts` → 4 passed · `money.spec.ts` → 8 passed
- `catalog-screen-access.spec.ts` → 2 passed · `production-board.spec.ts` → 7 passed
- `purchase.spec.ts` → 4 passed · `film-trades.spec.ts` → 2 passed
- `blowing-month-close.spec.ts` → 1 passed · `delivery.spec.ts` (untouched screen) → 1 passed
- Remaining specs (incl. `purchase-drawer-money.spec.ts`) plus the full unit suite: covered by the authoritative PR CI run below.

## Authoritative CI (same-repo runs; local claims above are measured, no raw logs committed)

- Code content (`src/`, `tests/`, feature map) last changed at `b8efd76e`; docs-only after.
  `https://github.com/HoangHuy-cgv/baobivanphat-v3/actions/runs/47514561623` —
  `check` pass, `scope` pass, `browser` 3/3 shards pass (57 E2E total); its `evidence`
  job failed only on a stale PR-body snapshot (reruns reuse the original event payload —
  measured), while the same paths-only body passes `evidence` on fresh `edited` events
  (e.g. run `47515131040`). Re-run the full suite via any fresh push to re-mint a single
  green run if needed.

## Runtime header verification (measured — local 1920x1080 DOM probe, no raw probe file committed)

Every screen: `h1.page__title.sr-only`, 1×1 px box (visually hidden, name kept).

- `/inventory?view=delivery` — h1 "Kho" hidden; tabs plain (incl. "Giao hàng"); unchanged (screenshot: `ui-header-consistency-v1/00-inventory-delivery-current.png`).
- `/quotations` — h1 "Xin giá" hidden; tabs "Chờ tính giá | Đã có giá | Lịch sử", zero counts.
- `/catalog` — h1 "Danh mục" hidden; tabs plain.
- `/purchase` — h1 "Mua hàng" hidden; tabs plain. v2: dropped extra page padding so toolbar/tabs sit at x232/y20/y27 like `/sales` (was x256/y36).
- `/production` — h1 "Sản xuất" hidden (already so on main); Kanban + filter tabs kept.
- `/money` — h1 "Tài chính" hidden; KPI cards kept; tabs sit at y80 below the KPI cards (sanctioned exception, not y27).
- `/blowing` — h1 "Sổ quỹ Máy thổi" hidden; KPI cards kept; status chips flush left at x232, month/search/CTAs far right (measured x232/308/411 vs x1258/x1374/x1666).
- `/blowing-documents` — h1 "Chứng từ Máy thổi" hidden; doc tabs flush left at x232/y27 (was x663); debt memo strip removed so the table starts directly below row 1.

## v2 fixes (Sếp review of v1 screenshots, head `3749060a` → `b8efd76e`; all figures measured)

- Baseline table (director, 1920x1080, runtime `getBoundingClientRect`):

| Screen | Toolbar x/y | Tabs x/y | Verdict |
| --- | --- | --- | --- |
| `/sales` (reference) | 232/20 | 232/27 | standard |
| `/quotations`, `/catalog`, `/inventory`, `/blowing-inventory`, `/production` | 232/20 | 232/27 | already match |
| `/purchase` | **256/36** | **256/43** | **padding outlier — fixed** |
| `/money` | 232/20 | 232/80 (below KPI cards, sanctioned) | keep |
| `/blowing` cash | 232/20, status chips left | month select occupied left slot | **month moved into tools, then row split — fixed** |
| `/blowing-documents` | 232/20 | **663/27** | **month select pushed tabs right — fixed** |

- Cash row 1 split: `.money-filter` holds `.money-filter__tabs` (testids unchanged) left and `.money-filter__tools` (month, search, `Lập phiếu`, `Chốt tháng`) right.
- Memo strip removal: documents table starts directly below row 1; loader totals unchanged.

## Screenshots (1920x1080, fresh from this branch)

Under `/home/huy/dev/artifacts/baobivanphat-v3/ui-header-consistency-v2/` (exact 10 files):

- `01-sales.png` · `02-quotations.png` · `03-catalog.png` · `04-purchase.png`
- `05-inventory.png` · `06-blowing-inventory.png` · `07-production.png` · `08-money.png`
- `09-blowing.png` (re-captured after cash row split) · `10-blowing-documents.png` (re-captured after memo strip removal)
- `/inventory` → `Giao hàng` unchanged: `/home/huy/dev/artifacts/baobivanphat-v3/ui-header-consistency-v1/00-inventory-delivery-current.png`
