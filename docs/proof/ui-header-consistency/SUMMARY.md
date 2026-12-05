# UI header consistency — proof summary

Branch `feat/ui-header-consistency` from `main` @ `bde015e0`.
Rule applied (matches `/sales` on main): no visible page title (`h1.page__title.sr-only`,
a11y name kept so `ui-page-titles` gate still passes), tabs/filters/CTA on row 1,
no `(N)` tab badge counts. KPI cards (`/money`, `/blowing`) and Kanban (`/production`)
kept. `/inventory` → `Giao hàng` untouched.

## Files changed (5)

- `src/modules/sales/views/QuotationFrame.tsx` — h1 → `sr-only`; tab labels no longer
  render `({counts[item.id]})`; removed now-unused `counts` computation (`QuotationTab`
  type still used by tab state).
- `src/modules/catalog/views/CatalogPage.tsx` — h1 → `sr-only`.
- `src/modules/purchase/views/PurchasePage.tsx` — h1 → `sr-only`.
- `src/modules/money/views/MoneyPage.tsx` — h1 → `sr-only` (KPI cards untouched).
- `src/modules/money/views/BlowingPage.tsx` — h1 → `sr-only` (covers both `/blowing`
  and `/blowing-documents`; KPI cards untouched).
- `/production` already `sr-only` on main — no edit. `/inventory` not edited.

## Static + unit (local, worktree)

- `node scripts/check.mjs --fast` → all 10 steps pass (comments, architecture, labels,
  refusal codes, area docs, features, binding types, typecheck, lint, build).
- `pnpm exec vitest run tests/unit/ui-page-titles.test.ts ui-con-tgt-txt ui-tbl-skip-meta`
  → 3 files, 29 tests pass.

## Targeted e2e (local, `ALLOW_LOCAL_E2E=1`, exit 0 each)

- `quotations.spec.ts` → 4 passed · `money.spec.ts` (+purchase-drawer-money) → 9 passed
- `catalog-screen-access.spec.ts` → 2 passed · `production-board.spec.ts` → 7 passed
- `purchase.spec.ts` → 4 passed · `film-trades.spec.ts` → 2 passed
- `delivery.spec.ts` (untouched screen) → 1 passed
- Full unit suite + 3-shard browser suite: left to PR CI.

## Runtime header verification (director 0901000003, 1920x1080, dev server + seed)

Every screen: `h1.page__title.sr-only`, 1×1 px box (visually hidden, name kept).

- `/inventory?view=delivery` — h1 "Kho" hidden; tabs plain (incl. "Giao hàng"); unchanged.
- `/quotations` — h1 "Xin giá" hidden; tabs "Chờ tính giá | Đã có giá | Lịch sử", zero counts.
- `/catalog` — h1 "Danh mục" hidden; tabs plain.
- `/purchase` — h1 "Mua hàng" hidden; tabs plain.
- `/production` — h1 "Sản xuất" hidden (already so on main); Kanban + filter tabs kept.
- `/money` — h1 "Tài chính" hidden; KPI tab labels kept ("Sổ quỹ 0 đ", …).
- `/blowing` — h1 "Sổ quỹ Máy thổi" hidden; KPI cards kept.
- `/blowing-documents` — h1 "Chứng từ Máy thổi" hidden; doc tabs plain.

## v2 fixes (Sếp review of v1 screenshots, head `3749060a` → new head)

Measured baseline (director, 1920x1080, runtime `getBoundingClientRect`):

| Screen | Toolbar x/y | Tabs x/y | Verdict |
| --- | --- | --- | --- |
| `/sales` (reference) | 232/20 | 232/27 | standard |
| `/quotations`, `/catalog`, `/inventory`, `/blowing-inventory`, `/production` | 232/20 | 232/27 | already match |
| `/purchase` | **256/36** | **256/43** | **padding outlier — fixed** |
| `/money` | 232/20 | 232/80 (below KPI cards, sanctioned) | keep |
| `/blowing` cash | 232/20, no tabs | month select occupied left slot | **month moved into tools — fixed** |
| `/blowing-documents` | 232/20 | **663/27** | **month select pushed tabs right — fixed** |

### v2 rework — `/blowing` cash row 1 split (Sếp: month+search still bunched left of status chips)

- `BlowingPage.tsx` cash header restructured: `.money-filter` now holds
  `.money-filter__tabs` (status chips `Tất cả | Chờ duyệt | Đã ghi sổ`,
  testids unchanged) on the left and `.money-filter__tools` (month select,
  search, `Lập phiếu`, `Chốt tháng`) on the right (`space-between`).
- `money.css` adds `.money-filter__tabs` (flex, gap 12, same as tools).
- Measured runtime (1920x1080): chips at x232/308/411; month x1258,
  search x1374, CTAs x1666/x1778 — tabs flush left, tools far right,
  matching `/sales` + `/blowing-documents`. Pixel profile: single header
  band y30-45, KPI cards y100-110 unchanged. `09-blowing.png` re-captured;
  `10-blowing-documents.png` pixel-identical (diff bbox None).

### v2 rework 2 — `/blowing-documents` memo strip removed (Sếp: extra line breaks consistency)

- `BlowingPage.tsx` documents branch no longer renders the
  `blowing-debt-memo` paragraph (`Người bán nợ Máy thổi … · Khách hàng nợ
  người bán …`); the table starts directly below row 1 like `/sales`.
  `money.css` drops the now-unused `.blowing-debt-memo` rule. Debt totals
  are still computed by the loader (no data/API change) — only the strip
  is gone. Feature-map `blowing.md` recipes updated to match (no memo
  assertions; close journey still proved by `blowing-month-close.spec.ts`).
- Runtime check: memo text and `blowing-debt-memo` testid absent from the
  a11y tree; pixel profile shows header band y30-45 then table header
  y90-100 with no strip in between. `10-blowing-documents.png` re-captured.

- `src/modules/purchase/public.css` — `.page--purchase` drops the extra
  `padding: 16px 24px` (shell already pads `20px 32px 0`) and `gap: 12px` →
  `8px` like `/sales`. Toolbar/tabs now at x232/y20/y27, pixel-identical row
  to sales (header band y30-45 in both PNG profiles).
- `src/modules/money/views/BlowingPage.tsx` — month `<select>` (testid
  `blowing-month` kept) moved into the actions/tools group on both modes:
  documents tabs now start flush left at x232/y27; cash keeps month with the
  filters. No testid or loader change, so `blowing-month-close`, `film-trades`
  and `money` e2e stay green.
- All `h1` stay `sr-only`; `ui-page-titles` passes unmodified.

## Screenshots (1920x1080, fresh from this branch)

Under `/home/huy/dev/artifacts/baobivanphat-v3/ui-header-consistency-v2/`:

- `00-inventory-delivery-current.png` (`/inventory` → `Giao hàng`, unchanged)
- `01-quotations.png` · `02-catalog.png` · `03-purchase.png` · `04-production.png`
- `05-money.png` · `06-blowing-cash.png` · `07-blowing-documents.png`
