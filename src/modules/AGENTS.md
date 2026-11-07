# Modules Architecture Policy (Minimalist & Lauren Tan `pstack` Edition)

## 1. Stack & Runtime (100% Cloudflare Free Tier)

- **Runtime**: Single Cloudflare Worker serving React SPA + `/api/*` Hono routes (`cloudflare.config.ts`). See [docs/tech/stack.md](../../docs/tech/stack.md) for the 4-layer architecture mapping.
- **Database & Storage**: Cloudflare D1 (SQLite via Drizzle ORM) + Cloudflare R2 (`baobivanphat-v3-media`).
- **Auth**: `better-auth` phone sign-in.

## 2. Module Layout & Encapsulation

Auto-discovery in `api/index.ts` and `app/main.tsx` loads `src/modules/*/routes.ts` and `src/modules/*/entry.tsx`:

```
src/modules/<name>/
  routes.ts     HTTP route boundary (discovered automatically by api/index.ts)
  entry.tsx     Browser route table (discovered automatically by app/main.tsx)
  schema.ts     Drizzle D1 tables owned by this module (single writer per table)
  model/        Pure domain types, state tables, and business rules (no DB/HTTP I/O)
  service/      DB reads/writes and transactional invariants
  views/        React screens (List + Drawer using platform UI kit; no direct DB/service imports)
  public.ts     Explicit cross-module contract (the ONLY file other modules may import)
```

## 3. Domain Modeling & Boundary Discipline (`pstack`)

1. **Model the Domain First (`principle-model-the-domain`)**:
   - Define the data model, lookup tables, and discriminated unions in `schema.ts` and `model/` before writing route handlers or UI components.
   - Make invalid states unrepresentable: use explicit status enums/discriminated unions instead of parallel boolean flags.
2. **Boundary Discipline (`principle-boundary-discipline` & `principle-type-system-discipline`)**:
   - **Parse, don't validate**: Validate and narrow untrusted HTTP inputs, query params, and JSON payloads once at `routes.ts` boundaries before passing typed values into `service/` or `model/`.
   - Never use `as` type assertions to silence the compiler on unvalidated external input. Inside `model/` and `service/`, trust the TypeScript types.
   - Only one module writes to a given D1 table (`schema.ts`). Other modules read or trigger changes exclusively through `../<module>/public.ts`.

## 4. UI Baseline & Verification Hooks

- Reuse the shared `Drawer`, `Pagination`, and table layout from `src/modules/platform/public.ts` and [docs/designs/ui-list-drawer-contract.md](../../docs/designs/ui-list-drawer-contract.md).
- Keep UI text in Vietnamese. Show short-names on lists and keep internal machine codes inside drawers or `data-*` attributes (except cylinder engraving codes).
- Put stable `data-testid` attributes on primary interactive elements (drawers, action buttons, form inputs, status banners) and document user-facing flows in [docs/features/README.md](../../docs/features/README.md).
