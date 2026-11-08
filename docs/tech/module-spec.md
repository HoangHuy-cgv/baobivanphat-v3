# Module Architecture & UI Specifications

Technical specification for `src/modules/*` components, view conventions, and UI contracts in Bao Bì Vạn Phát v3.

## 1. Cloudflare Runtime Context

* **Runtime**: Single Cloudflare Worker serving React SPA + `/api/*` Hono routes (`cloudflare.config.ts`).
* **Database & Storage**: Cloudflare D1 (SQLite via Drizzle ORM) + Cloudflare R2 (`baobivanphat-v3-media`).
* **Auth**: `better-auth` phone sign-in.

## 2. Directory Layout & Discovery

Auto-discovery in `api/index.ts` and `app/main.tsx` dynamically mounts `routes.ts` and `entry.tsx`:

```
src/modules/<name>/
  routes.ts     HTTP boundary (input validation & route handlers; discovered by api/index.ts)
  entry.tsx     Browser route table (discovered automatically by app/main.tsx)
  schema.ts     Drizzle D1 table definitions owned by this module (single writer per table)
  model/        Pure algebraic domain types, state machines, math formulas (ZERO DB/HTTP I/O)
  service/      Database reads/writes, transactional consistency, and storage calls
  views/        React screens (List + RecordDrawer using platform UI kit; no DB/service imports)
  public.ts     Explicit cross-module contract (the ONLY file other modules may import)
```

## 3. UI List + Drawer Contract

### List Table Conventions
* **Structure**: One fitted table (`useFitPagination`, `overflow-y: hidden`).
* **Column Sequence**: `STT` (56px) → Short-name identity → Borderless `status-badge` → Money columns (`Tổng cần thanh toán`, `Đã thu`, `Còn phải thu` right-aligned in `đ`).
* **Labeling**: Hide internal system codes (`DT`, `NVL`, `SP`, `DH`) from list rows (except cylinder engraving codes on the Print Tool list).
* **Primary Action**: Single `+ Thêm <thực thể>` button on the top toolbar.

### RecordDrawer (`src/modules/platform/public.ts`)
* **Mounting**: Mount `RecordDrawer` with three in-place modes: `view`, `create`, `edit`.
* **Header**: Displays entity short-name and close `×` button (`Escape` / backdrop click).
* **Body**: Property rows, optional money strip, sub-tables, and collapsible `<details>` audit history (`Lịch sử sửa (n)`).
* **Footer**: Right-aligned with at most one `button--primary` and a `button--ghost` cancel.

### Typography & Layout Tokens
* **Font**: `"Be Vietnam Pro"` (`--font`) at `--text-base`.
* **Tokens**: Follow `src/modules/access/views/theme.css` (`--drawer-width: 520px`).
* **Testability**: Place stable `data-testid` attributes on interactive elements for Playwright specs.
