# Modules Architecture Policy (Minimalist & Lauren Tan `pstack` Edition)

Defines module boundaries, runtime constraints, type-driven domain modeling, and the UI List + Drawer contract.

---

## 1. Stack & Runtime (100% Cloudflare Free Tier)

* **Runtime**: Single Cloudflare Worker serving React SPA + `/api/*` Hono routes (`cloudflare.config.ts`). Mapping in [docs/tech/stack.md](../../docs/tech/stack.md).
* **Database & Storage**: Cloudflare D1 (SQLite via Drizzle ORM) + Cloudflare R2 (`baobivanphat-v3-media`).
* **Auth**: `better-auth` phone sign-in.

---

## 2. Module Layout & Encapsulation

Auto-discovery in `api/index.ts` and `app/main.tsx` dynamically mounts `src/modules/*/routes.ts` and `src/modules/*/entry.tsx`:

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

---

## 3. Domain Modeling & Boundary Discipline (`pstack`)

1. **Model the Domain First (`model-the-domain`)**:
   * Define algebraic types and finite state machines in `model/` before writing route handlers or UI components.
   * **Make invalid states unrepresentable**: Use discriminated tagged unions (`{ state: 'draft' } | { state: 'sale' } | { state: 'cancel' }`). Multiple independent boolean flags (`isPaid`, `isDelivered`, `isProcessing`) are strictly forbidden.
   * `model/` MUST remain pure functions and types: zero D1 database imports, zero HTTP imports.
2. **Boundary Discipline ("Parse, don't validate")**:
   * Narrow untrusted external input (HTTP JSON, query params, form inputs) once at `routes.ts` boundaries before passing typed domain values to `service/` or `model/`.
   * Inside `model/` and `service/`, trust TypeScript types. Never use `as` type casts to silence compiler warnings.
3. **Single Writer Table Ownership**:
   * Exactly one module owns and writes to a given D1 table (`schema.ts`).
   * Other modules must interact exclusively through `../<module>/public.ts`. Direct cross-module imports of internal tables or services are blocked by ESLint (`Tier 2 Lint`).

---

## 4. UI List + Drawer Contract & Verification Hooks

* **List Table**:
  * One fitted table (`useFitPagination`, `overflow-y: hidden`).
  * Column sequence: `STT` (56px) → Short-name identity → Borderless `status-badge` → Money columns (`Tổng cần thanh toán`, `Đã thu`, `Còn phải thu` right-aligned in `đ`).
  * Hide internal system codes (`DT`, `NVL`, `SP`, `DH`) from list rows (except cylinder engraving codes on the Print Tool list).
  * Primary creation action is a single `+ Thêm <thực thể>` button on the top toolbar.
* **RecordDrawer (`src/modules/platform/public.ts`)**:
  * Mount `RecordDrawer` with three in-place modes: `view`, `create`, `edit`.
  * Header: Displays entity short-name and close `×` button (`Escape` / backdrop click).
  * Body: Property rows, optional money strip, sub-tables, and collapsible `<details>` audit history (`Lịch sử sửa (n)`).
  * Footer: Right-aligned with at most one `button--primary` and a `button--ghost` cancel.
* **Typography & Layout Tokens**:
  * Font: `"Be Vietnam Pro"` (`--font`) at `--text-base`. No monospace chips on business codes.
  * Tokens: Follow `src/modules/access/views/theme.css` (`--drawer-width: 520px`).
* **Verification Hooks**:
  * Place stable `data-testid` attributes on interactive elements (drawers, action buttons, form inputs, status banners).
  * Document browser navigation paths in [docs/features/README.md](../../docs/features/README.md).
