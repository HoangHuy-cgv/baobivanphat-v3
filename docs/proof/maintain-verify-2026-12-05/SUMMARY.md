# Maintain verify-baobivanphat-v3 — proof summary (2026-12-05)

Docs-only maintenance pass over `.agents/skills/verify-baobivanphat-v3/`
(11 files). No product code touched.

## Method

- Read the maintain-verification-skill playbook and followed every step.
- 9 read-only source readers (one per feature file) returned summaries,
  source entry points, likely drift with citations, and one live recipe each.
- Live drive on one shared `pnpm dev` instance: `doctor` before (usable:
  true) and after (usable: true); every feature driven with `open`,
  `console`, and `network-log`; `labels` across all 10 sidebar routes.
- Full run notes and raw artifacts (per-feature JSON/`.exit`/PNG,
  `labels.json`, doctor outputs) live outside the repo at
  `/home/huy/dev/artifacts/baobivanphat-v3/maintain-verify-2026-12-05/`.

## Live results (2026-12-05, imported dev database, read-only drives)

- All 9 hubs open with exit 0, no page/console errors, no failed requests:
  `/sign-in` (anonymous), `/catalog`, `/sales`, `/quotations`,
  `/purchase`, `/production`, `/inventory`, `/money`, `/blowing`,
  `/blowing-documents`, `/blowing-inventory`.
- `/inventory` renders the empty state on this database; asserted
  explicitly (`Chưa có dữ liệu`), exit 0.
- `/` redirects to `/sales` (screen Đơn hàng), exit 0.
- Purchase ARIA carries exactly 3 tabs; no print tab.
- Blowing ARIA carries Doanh thu / Chi phí / result / fund cards; no
  receivables/payables cards.
- `labels` exits 0: 10/10 routes match.

## Drift fixed in this PR

- `references/helpers.md`: command list gains `labels` and `measure`.
- `references/fixtures.md`: the alias table becomes the true known-route
  list (`control-v3` takes any route path; no alias table), adding `/`,
  `/change-password`, `/blowing-inventory`, `/blowing-documents`.
- `SKILL.md`: `maintain` anchors on `/`, which redirects to `/sales`.
- `features/README.md`: labels note refreshed to the 2026-12-05 all-match
  run; sales/purchase/inventory rows gain their proving specs;
  `ui-tbl-skip-meta.spec.ts` recorded as a cross-cutting probe.
- `features/purchase.md`: print tab corrected to the three real tabs;
  proving specs added; drawer-guard gotchas added.
- `features/inventory.md`: `group=material` corrected to API-alias-only;
  scrap scoping corrected to per-page lists; `delivery.spec.ts` added.
- `features/blowing.md`: KPI cards corrected; month selector covers daily
  output; `/blowing-inventory` cross-linked to the Kho map.
- `features/sales.md`: `tool-charge` and `sales-edit-history` specs added;
  workshop-manager read-only access noted.
- `features/quotations.md`: unpriced-catalog reuse included; first-line
  lock covers the print type.
- `features/catalog.md`: pricing gotcha corrected (silk price on product
  for `tui_ngcs`; cylinder pricing on the print tool).
- `features/money.md`: compose defaults reworded to category/account/unit.

## Gaps (reported, not in this PR)

- Harness gap: `maintain` exits 1 on a legitimately empty hub (its own
  empty-state guard trips and it accepts no `--expect-*` flags). The
  harness lives outside the skill directory, so no fix here.
- Product gap: none proven.
