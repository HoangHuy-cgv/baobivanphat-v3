# Workspace Agents Contract (Minimalist & Lauren Tan `pstack` Edition)

Follow [`src/modules/AGENTS.md`](src/modules/AGENTS.md) for stack, module boundaries, domain modeling, and UI-first delivery.

## 1. Core Principles (Musk Algorithm + Lauren Tan `pstack`)

1. **Question & Delete First (`subtract-before-you-add`)**: Build for the real factory scale (1–10 orders/day, 5–10 users). Delete dead code, unused branches, and obsolete docs before adding new features.
2. **Migrate Callers Then Delete Legacy APIs (`migrate-callers-then-delete-legacy-apis`)**: Assume every agent only sees the files it opened and copies the nearest neighbor. Never leave old and new patterns side-by-side; migrate all callers and delete the old API/table/doc in the same change.
3. **UI-First, Thin Backend**: Deliver working screens (List + Drawer) backed by direct Drizzle D1 queries and Hono routes. Do not build speculative backend abstractions.
4. **Identifiers English, UI Vietnamese**: Code identifiers stay English; UI labels stay Vietnamese (`docs/business/glossary.md`).
5. **Report Business Outcomes**: Report passed checks, refusal cases verified, and screen URLs; never dump raw stack traces or unverified claims.

## 2. 4-Tier Enforcement Pyramid (`correct` & `encode-lessons-in-structure`)

When a mistake happens or a rule is added, push enforcement as high up this pyramid as possible rather than writing prose warnings:

| Rule | Enforced By |
| :--- | :--- |
| Module route/view registration without central merge conflicts | **Tier 1 (Architecture)**: `import.meta.glob("../src/modules/*/routes.ts")` in `api/index.ts` & `entry.tsx` in `app/main.tsx` |
| Cross-module encapsulation (`../<module>/public.ts` only) | **Tier 2 (Lint)**: `no-restricted-imports` in `eslint.config.js` (`src/modules/**/*.{ts,tsx}`) |
| Browser views isolated from server DB (`drizzle-orm`, `service/`, `schema.ts`) | **Tier 2 (Lint)**: `no-restricted-imports` in `eslint.config.js` (`src/modules/*/views/**/*.{ts,tsx}`) |
| No `process.env` in browser/worker runtime | **Tier 2 (Lint)**: `no-restricted-properties` in `eslint.config.js` |
| Compile-time domain exhaustiveness & Cloudflare bindings | **Tier 2 (Types)**: `cf workers types` + `tsc --noEmit` (`strict: true`) |
| Business invariants, refusal messages, and end-to-end user flows | **Tier 3 (Tests & Harness)**: `vitest` (`pnpm test:unit`), Playwright (`pnpm test:e2e`), and `docs/features/README.md` (`node scripts/control-v3.mjs`) |

## 3. Clarification Gate

1. Search `docs/business/`, `docs/decisions.tsv`, and the code before asking.
2. Ask **only** when a real business rule is missing or contradictory (who acts, what happens to money or stock, what refusal the user sees). Decide schema, file layout, and API shape yourself.
3. Batch questions into one turn with 2–4 concrete situation options and mark `(Recommended)` on the simplest safe option.

## 4. Verification & Feature Map Maintenance

1. Run `pnpm check` (`cf workers types`, `tsc --noEmit`, `eslint`, `vitest`) after code edits.
2. Run `pnpm test:e2e` or drive the affected feature via `docs/features/README.md` (`node scripts/control-v3.mjs`) when changing user-facing screens or workflows.
3. **Keep the Feature Map in sync (`maintain-verification-skill`)**:
   - `docs/FEATURES.md` tracks the project's feature acceptance backlog.
   - `docs/features/` is the **User-POV Verification Feature Map** (how to navigate to and drive every shipped feature in a real browser, with zero internal implementation details). Update the matching `docs/features/<feature>.md` in the same change whenever routes, `data-testid` hooks, or user-visible flows change.
4. Stage explicit file paths (`git add -- <path>...`); never run `git add -A` or `git add .`.
