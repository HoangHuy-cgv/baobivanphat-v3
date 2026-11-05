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
  manifest.ts   name, depends[], ownedTables[], routes[], roles[], docPath
  schema.ts     database tables owned by this module
  model/        pure TypeScript: domain types, invariants, calculators (no React, no DB, no HTTP)
  service/      database reads/writes, transactions, sequences
  views/        React screens (route loaders, action handlers)
  public.ts     the ONLY surface another module may import
```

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
- **S9** An exception is a decision. Adding a module-level exception requires a row in `docs/decisions.tsv`.

### Forbidden Patterns (Zero Slop)
- **F1 (No `useEffect`)**: Strictly forbidden to synchronize state or compute derived values. Data fetching uses route loaders; mutations run in explicit event handlers.
- **F2 (No AI Narrative Comments)**: Comments explaining intent, repeating code, or holding TODOs are banned. A comment is allowed ONLY if it cites an exact section of a business spec.
- **F3 (No Deep Imports)**: Importing `modules/x/...` from outside module `x` fails the build mechanically.
- **F4 (No DB Access in Views)**: `views/` cannot import database instances or run SQL.
- **F5 (No Type Suppression)**: No `@ts-ignore`, `@ts-expect-error`, or `eslint-disable` to bypass type checks.
- **F6 (No Dual Writers)**: A derived value is never stored twice. Balances are derived from ledgers.

### Enforcement
- **E1**: Every rule above is enforced mechanically by `node scripts/check-boundaries.mjs`, TypeScript compiler, or linter.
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
- **Business Exception - Cylinder Code (`CTI`)**: Displayed directly on the Print Tool list table because cylinder codes (`CTI-xxxxx`) are universal physical wording between printing workshops and cylinder engravers.

### 5.2 Fitted Table Layout (No Vertical Page Scroll)
- **Zero Page Scroll**: Screens utilize fitted pagination (`useFitPagination`). Page height adapts dynamically to viewport without vertical page scrollbars (`overflow-y: hidden`).
- **First Column**: Always `STT` (numerical sequential index, 1-based, centered, muted color `--text-muted`).
- **Clean Table**: Borderless table container (`border: none`), subtle horizontal hairline rows (`border-bottom: 1px solid var(--border-hairline)`), no bottom border on last row.
- **No Border Enclosures**: Status badges and code tags must not use heavy boxed borders (`border: none`).

### 5.3 Drawer Master-Detail Interaction
- **Toolbar Action**: Primary "+ Thêm [Thực thể]" button resides exclusively on the top tab toolbar.
- **Row Click**: Clicking any table row opens a side Drawer from the right.
- **Drawer Header**: Displays the entity short-name (or CTI code), with a borderless red `×` close icon (`button[aria-label="Đóng"]`). No redundant text "Đóng" button. Closes via `×`, backdrop click, or `Escape`.
- **Drawer Body**: Shows detailed properties, technical specs, related sub-records (e.g. BOM versions), and system identifiers.
- **Drawer Footer**: Houses action buttons ("Sửa", "Lưu", "Hủy").
- **1-Click Row Actions**: Quick operational actions (e.g. Unlocking locked accounts) reside directly on the table row as a single-click button.

