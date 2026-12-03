# Frontend & UI/UX Audit — baobivanphat-v3 (READ-ONLY, Phase 1/2)

## Metadata
- Repo: baobivanphat-v3 (internal ERP, Vietnamese)
- HEAD: `5c2eefe` — `fix(csp): allow Cloudflare Web Analytics beacon (#323)`
- Date (UTC): 2026-12-03
- Stack: React 19 + Vite SPA + React Router data mode, plain CSS (no framework), dark-only theme
- Routes audited (11): `/`, `/catalog`, `/quotations`, `/sales`, `/purchase`, `/production`, `/inventory`, `/money`, `/blowing`, `/blowing-documents`, `/sign-in`
- Method: static code audit (all `src/`, `app/`, `index.html`) + live read-only navigation via `scripts/control-v3.mjs` (maintain/snapshot/console/network-log), desktop 1440×900 + mobile 390×844 screenshots, `pnpm build` stats
- No writes were made to the repo; no business-data mutations (only seeded the worktree's own fresh local D1; canonical `.cloudflare/state` untouched)

## Scorecard

| Category | Checks | Pass | Partial | Fail | Score |
|---|---|---|---|---|---|
| 1. Usability heuristics & task flows | 12 | 8 | 3 | 1 | 73 |
| 2. Edge states (loading/empty/error/confirm/validation) | 10 | 5 | 3 | 2 | 60 |
| 3. Accessibility (semantics/keyboard/aria/contrast/targets) | 14 | 7 | 4 | 3 | 61 |
| 4. Responsive desktop + mobile | 8 | 3 | 2 | 3 | 44 |
| 5. Visual polish & consistency | 10 | 6 | 3 | 1 | 70 |
| 6. Runtime hygiene (console/network/meta/bundle/URL-state) | 8 | 5 | 2 | 1 | 72 |
| **Overall** | **62** | **34** | **17** | **11** | **63/100** |

## Verdict: NO-GO (until P0 fixed) → then conditional GO
- P0 RWD-01: app is effectively unusable at 390px (sidebar never collapses, tables clipped, filter cards overlap). Any mobile use is blocked.
- P0 ACT-01: one-click irreversible draft-order cancel with no confirmation.
- After those two, remaining P1/P2 are fixable in place; desktop ERP flow is otherwise coherent.

## Findings register (ranked)

### P0
- **RWD-01 — Sidebar never collapses; mobile layout crushed.** 390×844: fixed 200px sidebar eats ~40% width, tables clipped mid-column ("Khách h…", "Đối tượ…"), money filter segments + summary cards wrap/overlap ("Đã ghi s…/Đã hủy" over card). Zero `@media` in `screens.css`; only one print query in `platform/public.css`. Principle: responsive = usable at declared breakpoints. Route: all, mobile. Files: `src/modules/access/views/ShellLayout.tsx:40-60`, `src/modules/access/views/screens.css:110-128` (no collapse rules). Evidence: `screenshots/mobile-sales-390.png`, `mobile-money-390.png`, `mobile-catalog-390.png`.
- **ACT-01 — Draft order "Hủy đơn" is one click, no confirm, no undo.** `cancel-draft` posts immediately from a single submit button; confirmed orders get a 2-step reason flow but drafts (the most-clicked state) do not. Financially destructive, no undo anywhere in the app (grep: zero undo/restore affordances). Principle: confirm destructive/irreversible actions. File: `src/modules/sales/views/OrderActions.tsx:31-45`. Evidence: code; `screenshots/desktop-sales.png`.

### P1
- **NAV-01 — Dead CSS classes for the "Máy thổi" nav group; icon overlaps heading.** `ShellLayout.tsx:54-56` renders `nav__group/nav__sep/nav__heading`, but no stylesheet defines them (repo-wide grep: only that tsx). Every desktop screenshot shows the blowing icon struck through the "Máy thổi" text. Fix: add the three rules or drop the group wrapper. Evidence: all `screenshots/desktop-*.png`.
- **URL-01 — Tab/search/page state lost on refresh; no deep links.** Catalog (`CatalogPage.tsx:115-117`), purchase (`PurchasePage.tsx:72-77`), sales (`SalesFrame.tsx:95-100,214`), quotations (`QuotationFrame.tsx`, useState) keep tab/query/page in `useState`. Only money/blowing/inventory use `useSearchParams` (good pattern to copy). Principle: URL as state for filters/tabs/pagination.
- **HEAD-01 — No h1 on most pages; home h1 is the user name.** `<h1>` exists only on sign-in, change-password, home (employee name "Bảo"), production, refusal. Catalog/sales/purchase/money/inventory/blowing/quotations render tabs with no page title. Screen-reader users get no page identity. Files: `src/modules/access/views/HomePage.tsx:13`, `CatalogPage.tsx:139` (`<main>` with no heading).
- **INP-01 — Input text 13–14px triggers iOS auto-zoom.** `.field__input` 14px (`screens.css:86`), money variant 13px (`money.css:326`). WCAG/mobile guideline: ≥16px on mobile inputs. Affects every drawer/form on phones.
- **FOC-01 — Drawer keyboard trap missing; focus rings incomplete.** `Drawer.tsx:23-31` focuses panel + handles Escape (good) but no focus trap, no focus return to the opener, and `tab` roles elsewhere have no arrow-key handling. `:focus-visible` exists only for tabs/seg/buttons/production-card (`platform/public.css:138,185,596`, `production/public.css:102`) — nav links, pagination buttons, drawer close, icon buttons have no visible ring.
- **LBL-01 — Placeholder-as-label in create/edit drawers.** Partner drawer (`partner/Form.tsx:24-68`, screenshot) shows only placeholders ("Tên đối tác ngắn gọn (vd: An Nhiên)…"); labels vanish once typed. `aria-label` exists (SR ok) but sighted/low-vision users lose field identity. Same pattern in material/print-tool/employee drawers. Evidence: `screenshots/desktop-catalog-drawer.png`.
- **PAG-01 — Pager "Trước 1 Sau" on empty tables, inconsistently.** Money/catalog/inventory render `<Pagination>` with 0 rows; purchase/blowing hide it. Empty + single-page lists should hide the pager (copy whichever call site already does). Evidence: `desktop-money.png`, `desktop-catalog.png`, `desktop-inventory.png` vs `desktop-purchase.png`. Component: `platform/views/Pagination.tsx:8-58` (never self-hides).

### P2
- **CON-01 — `--text-faint #737373` contrast 4.03:1 on canvas (needs 4.5).** Used for placeholders (`screens.css:98-101`), pagination dots, muted headers. Measured with WCAG formula (evidence script below). Fix: lighten to ~`#8a8a8a` (≥4.5) or restrict faint to large/decorative text. Files: `platform/public.css:14`, usages above.
- **TBL-01 — Tables: `<th>` without `scope`, no `<caption>`.** All catalog tables (`partner/Table.tsx:33-38`, `material/product/print-tool/Table.tsx`) and drawer line tables emit bare `<th>`. Small fix, real SR benefit.
- **TXT-01 — 10–11.5px micro text.** `money.css:252` (10px), `sales.css:490,1096` (11.5px), `sales.css:1128` (10px mobile), `purchase/public.css:628` (10px). Below 12px floor; fails zoom/reflow expectations.
- **JAR-01 — Cryptic headers "KK"/"PT" + unexplained codes.** Inventory scrap table (`InventoryPage.tsx` "Bán phế liệu" section) shows `KK`, `PT` with no legend/tooltip. Glossary (`src/labels/`) is otherwise consistent — extend it.
- **INV-01 — Second table ("Bán phế liệu") has headers, zero rows, no empty message.** First table shows "Chưa có dữ liệu"; second shows nothing. Copy the `CatalogTable` empty pattern. Evidence: `desktop-inventory.png`.
- **SKIP-01 — No skip link.** `shell__main` has no skip target; keyboard users tab through the whole nav on every page. One-link fix in `ShellLayout.tsx`.
- **META-01 — `index.html` thin metadata.** Has `lang="vi"`, title, favicon, font preload (good) but no `meta description`, no `theme-color`, no manifest/OG. File: `index.html:1-13`.
- **UNDO-01 — No undo for any destructive op** (cancel order/voucher/PO, deactivate partner/employee). Post-action toast + undo would cover ACT-01 class issues. Grep found zero undo affordances.
- **TGT-01 — Sub-44px touch targets on mobile paths.** Pagination 32px (`platform/public.css:326`), drawer close 32px, sign-out 28px (`screens.css:234`), money inputs 36px high, nav rows ~36px. Desktop ≥24px passes; mobile needs ≥44px.

### P3
- **DARK-01 — `color-scheme: dark` only, no light theme** (`platform/public.css:2`). Acceptable for internal ERP, but OS-level `light` users get forced dark. Note and park.
- **BUN-01 — Upfront JS ~367KB raw / ~117KB gzip** (`index` 209KB + `public` 65.9KB gzip). Fine for LAN ERP; per-route chunks 21–65KB lazy (good). Revisit only if 4G field use matters. Evidence: build log.
- **HST-01 — Home cards duplicate sidebar nav with no extra value** (`HomePage.tsx`, `desktop-home.png`). Either add KPIs/shortcuts or drop. Cosmetic.

## What worked (keep)
- Vietnamese glossary centralized in `src/labels/` and used consistently; Vietnamese copy is natural ("Chưa có dữ liệu", "Chốt đơn", "Hủy đơn").
- `role=dialog aria-modal labelledby` + Escape + initial focus on every Drawer; `role=status/alert` strips; tab `aria-selected`; sign-in `autocomplete` correct.
- Confirmed-order cancel and month-close (`CloseMonthForm` w/ revenue/cost summary) use 2-step confirm — extend that pattern to ACT-01.
- Zero console errors and zero failed requests on all 11 routes (evidence logs). `pnpm build` clean in 1.39s.
- money/blowing/inventory URL-as-state is the right pattern — roll out to catalog/purchase/sales/quotations.

## What could NOT be verified
- Populated-table density/overflow (seed has no partners/products/orders; only read-only empty states + one create drawer were exercised — no rows created, no submits pressed).
- Drawer focus-trap/return and real keyboard-only flows (headless snapshot only; needs manual pass).
- Real-device iOS zoom/JPEG performance, print stylesheets (only code-read), screen-reader announcement order.
- Change-password and refusal screens (not reached with the seeded director session).

## Evidence map
- `screenshots/` — 11 desktop + 5 mobile PNGs (names say route/viewport).
- `evidence/` — raw stems: `maintain` report (all screens resolve, 0 page errors), per-route `console` (0 errors) + `network-log` (0 failed), build log in `dev-server.log` tail, `*.json` ARIA snapshots.
- Contrast: `node -e` WCAG calc in run notes (faint #737373 = 4.03; muted #a3a3a3 = 7.58; body #f5f5f5 = 17.54 on `#110f0d`).
- Commands run (exit codes): `db-migrate` (0, 58 applied to worktree-local D1), `control-v3 maintain` (0), 11× `console` (0), 11× `network-log` (0), `pnpm build` (0, 1.39s). Full logs under `evidence/`.
