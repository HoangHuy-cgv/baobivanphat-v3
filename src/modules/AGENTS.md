# Modules Architecture Policy (Minimalist Edition)

## 1. Stack & Runtime (100% Cloudflare Free Tier)

- **Runtime**: Single Cloudflare Worker serving React SPA + `/api/*` Hono routes (`cloudflare.config.ts`).
- **Database & Storage**: Cloudflare D1 (SQLite via Drizzle ORM) + Cloudflare R2 (`baobivanphat-v3-media`).
- **Auth**: `better-auth` phone sign-in.

## 2. Module Layout (UI-First & Thin CRUD)

Auto-discovery in `api/index.ts` and `app/main.tsx` loads `src/modules/*/routes.ts` and `src/modules/*/entry.tsx`:

```
src/modules/<name>/
  routes.ts     HTTP route table (discovered automatically by api/index.ts)
  entry.tsx     Browser route table (discovered automatically by app/main.tsx)
  schema.ts     Drizzle D1 tables owned by this module
  views/        React screens (List + Drawer using platform UI kit)
  service/      DB reads/writes and business invariants (keep thin; merge model/ here when simple)
  public.ts     Exports shared with other modules
```

## 3. UI Baseline

- Reuse the shared `Drawer`, `Pagination`, and table layout from `src/modules/platform/public.ts` and [docs/designs/ui-list-drawer-contract.md](../../docs/designs/ui-list-drawer-contract.md).
- Keep UI text in Vietnamese. Show short-names on lists and keep internal machine codes inside drawers or `data-*` attributes (except cylinder engraving codes).
