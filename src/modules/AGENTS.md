# Modules Architecture Policy (Dune Standard)

Status: 2026-11-04. Technical architecture decided with the agent.
This file governs **code shape, boundaries, and mechanical constraints** for all feature modules under `src/modules/`.

## 1. Stack & Runtime
- Cloudflare Workers + Static Assets, D1 (SQLite), R2, better-auth, Drizzle ORM, Vite + React + TypeScript.
- A second runtime, database, or UI framework requires a decision row.

## 2. Module Shape
One module = one directory = one owner.

```
src/modules/<name>/
  manifest.ts   name, depends[], ownedTables[], docPath
  routes.ts     reserved file: HTTP route table, discovered by api/index.ts
  entry.tsx     reserved file: browser route table, discovered by app/main.tsx
  schema.ts     database tables owned by this module
  model/        pure TypeScript: domain types, invariants, calculators (no React, no DB, no HTTP)
  service/      database reads/writes, transactions, sequences
  views/        React screens (route loaders, action handlers)
  public.ts     the ONLY surface another module may import
```

`routes.ts` and `entry.tsx` are reserved file names. `api/index.ts` and `app/main.tsx` build their tables with `import.meta.glob` over those names, so a new route or screen adds files inside one module and edits no shared root. `scripts/check-routes.mjs` fails when a module has no `routes.ts`, when one route is declared twice, when a manifest keeps a `routes` or `roles` copy, or when `docs/MAP.md` and the route tables disagree.

| Module | Owns |
| :--- | :--- |
| `access` | employees, roles, permission matrix, screen access |
| `catalog` | partners, products, materials, print tools |
| `sales` | sales orders, lines, order history, quantity lock |
| `purchase` | purchase orders, receipts, supplier returns |
| `print` | print jobs, dispatch, return, write-off |
| `production` | work orders, job cards, step reports, kanban |
| `delivery` | deliveries, delivery lines, proof photos |
| `inventory` | stock ledger, stock balance, adjustments, scrap, print tool location |
| `money` | cash vouchers, wallet, allocations, refunds, payables |
| `platform` | auth, codes, attachments, change log |

## 3. Dune Architectural Rules

### Structural Rules (Paved Path)
- **S1** Every file of a feature lives strictly in that feature's module directory.
- **S2** A module declares every external module it imports in `manifest.depends`.
- **S3** Another module is reachable only through its `public.ts`.
- **S4** Only a module's `service/` writes that module's database tables.
- **S5** `depends` must be acyclic. A cycle is a design error, not a merge conflict.
- **S6** One business rule, one home. State it once in `docs/business/`; every other mention is a real link.
- **S7** One path. Each recurring action has one route through code. A second path is a defect.
- **S8** No shared grab-bag. A helper lives in the module that owns its concept; it moves to `platform` only when a second module needs it and it carries no business rule.
- **S9** An exception is a decision. Adding a module-level exception requires a row in `docs/decisions.tsv`. A row that fully replaces an earlier one deletes it in the same change; a row that replaces only part says which part. An allowlist row is an exception: it carries an entry, a reason of at least 10 characters, an owner, and an expiry or "-"; `node scripts/check-allowlists.mjs` fails a row without them.

- **S10 One UI kit, Vietnamese labels.** Data-listing views share one kit: it lives in `platform/views`, is imported through `platform/public.ts`, and its stylesheet is `platform/views/kit.css`. No other module defines a kit component (drawer, table, toolbar, search, strip, pagination), restates a kit selector, or adds a second copy of a kit style under another prefix. User-facing text is Vietnamese: an API code renders only inside `<code>` or a `data-*` attribute next to its Vietnamese label, never as bare text; no English UI literal survives in `views/`.

### Forbidden Patterns (Zero Slop)
- **F1 (No `useEffect`)**: Strictly forbidden to synchronize state or compute derived values. Data fetching uses route loaders; mutations run in explicit event handlers.
- **F2 (No AI Narrative Comments)**: Comments explaining intent, repeating code, or holding TODOs are banned. A comment is allowed ONLY if it cites an exact section of a business spec.
- **F3 (No Deep Imports)**: Importing `modules/x/...` from outside module `x` fails the build mechanically.
- **F4 (No DB Access in Views)**: `views/` cannot import database instances or run SQL.
- **F5 (No Type Suppression)**: No `@ts-ignore`, `@ts-expect-error`, or `eslint-disable` to bypass type checks.
- **F6 (No Dual Writers)**: A derived value is never stored twice. Balances are derived from ledgers.

### Enforcement
- **E1**: Every rule above is enforced mechanically by `node scripts/check-boundaries.mjs`, `node scripts/check-routes.mjs`, `node scripts/check-ui-kit.mjs`, `node scripts/check-allowlists.mjs`, TypeScript compiler, or linter.
- **E2**: A rule broken twice becomes a fixed mechanical check, not a longer prompt.

## 4. Documentation Mapping

| Kind | Canonical Home |
| :--- | :--- |
| Business rule | The owning file in `docs/business/` |
| Name, code, glossary label | `docs/business/glossary.md` |
| Module boundary & code shape | This file (`src/modules/AGENTS.md`) |
| Architectural decisions | `docs/decisions.tsv` |
| Platform fact, version, stack | `docs/tech/stack.md` |
| Feature order and done-when | `docs/FEATURES.md` |

## 5. UI Baseline Policy (Partner Baseline)

All data-listing views and master screens must strictly conform to the Partner UI Baseline.

### 5.1 Naming & Identifier Discipline
- **short-name (Tên ngắn/thường gọi)**: The primary identifier shown across all operational UI layouts, tables, cards, and drawer headers. Short, recognizable, daily business wording.
- **full-name (Tên pháp lý đầy đủ)**: Used exclusively for document exports, formal contracts, e-invoices, and legal paperwork. Stored in DB alongside short-name; editable in master forms; never crowded onto compact table rows.
- **System Codes (`DT`, `NVL`, `SP`)**: Hidden from primary UI list tables. Codes belong to backend linkage, URLs, and automated test attributes (`data-*-code`). They are inspected only inside detail Drawers.
- **Business Exception - Cylinder Code**: Displayed directly on the Print Tool list table because cylinder engraving codes (e.g. `G4010806`) are universal physical wording between printing workshops and cylinder engravers.

### 5.2 Fitted Table Layout (No Vertical Page Scroll)
- **Zero Page Scroll**: Screens utilize fitted pagination (`useFitPagination`). Page height adapts dynamically to viewport without vertical page scrollbars (`overflow-y: hidden`).
- **First Column**: Always `STT` (numerical sequential index, 1-based, centered, muted color `--text-muted`).
- **Clean Table**: Borderless table container (`border: none`), subtle horizontal hairline rows (`border-bottom: 1px solid var(--border-hairline)`), no bottom border on last row.
- **No Border Enclosures**: Status badges and code tags must not use heavy boxed borders (`border: none`).

### 5.3 Drawer Master-Detail Interaction
- **Toolbar Action**: Primary "+ Thêm [Thực thể]" button resides exclusively on the top tab toolbar.
- **Row Click**: Clicking any table row opens a side Drawer from the right.
- **Drawer Header**: Displays the entity short-name (or cylinder code), with a borderless red `×` close icon (`button[aria-label="Đóng"]`). No redundant text "Đóng" button. Closes via `×`, backdrop click, or `Escape`.
- **Drawer Body**: Shows detailed properties, technical specs, related sub-records (e.g. BOM versions), and system identifiers.
- **Drawer Footer**: Houses action buttons ("Sửa", "Lưu", "Hủy").
- **1-Click Row Actions**: Quick operational actions (e.g. Unlocking locked accounts) reside directly on the table row as a single-click button.

### 5.4 Typography (One Font)
- **One family**: Every screen renders `"Be Vietnam Pro"` through `--font`. A second family, including a browser monospace on `code`, is a defect.
- **One code size**: Text inside `code` renders at `--text-base`, the size of the row or field that holds it. The engraving code reads at the same size as the product name beside it.
- **No chip**: A code carries no background, no border, no padding, and no radius. It reads as plain text in its row, so a code and a name look like the same kind of fact.
- **Controls inherit**: `button`, `input`, `select`, and `textarea` inherit the family and the size, so no control falls back to a system face.
- **Home**: the face is self-hosted in `public/fonts/be-vietnam-pro.css`; the single `code` rule in `theme.css` carries the family and the size, and no other stylesheet restates them.

## 6. Code Size

Measured on physical lines, blanks and comments included. Test files are exempt.

- **C1**: A file is at most 500 lines.
- **C2**: A React component is at most 200 lines.
- **C3**: A function is at most 80 lines.
- **C4**: New behaviour adds a file in its module. It never extends a file already at its limit.
- **C5**: Split on an axis the domain already has (tab, use case, aggregate), never on a line count.

**Enforcement**: `node scripts/check-lines.mjs`, inside `pnpm check`. Exit 1 names the file, its size, and its limit.
**Exception**: one row in `scripts/line-budget.allow.tsv` (entry, reason, owner, expires). The line check fails on a row whose file dropped under the limit and on more rows than the budget; `node scripts/check-allowlists.mjs` fails a row with no owner, a reason under 10 characters, or an expired date.

