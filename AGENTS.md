# Workspace Policy (Bao bi Van Phat)

Operational contracts and verification standards for the `baobivanphat-v3` repository.
Module code conventions are strictly owned by [`src/modules/AGENTS.md`](src/modules/AGENTS.md).

---

## 1. Operating Boundaries (User Policy)

1. **Factory Scale (Musk Minimalism)**:
   * Build strictly for a small factory: 5–10 staff, processing 1–10 orders/day.
   * Speculative enterprise features, multi-step approval workflows, and unrequested adapters are forbidden.
2. **Identifiers English, UI Vietnamese**:
   * Database columns, code identifiers, API routes, and specs are 100% English.
   * User-facing UI labels, error toasts, and button texts are strictly Vietnamese, mapped via [docs/business/glossary.md](docs/business/glossary.md).
3. **Clarification Gate**:
   * Search `docs/business/`, `docs/decisions.tsv`, and existing code before asking questions.
   * Ask **only** when a real business rule, financial balance, or user refusal is missing or contradictory. Decide schema, file layout, and API shape yourself.
   * Batch questions into one turn with 2–4 concrete situation options, marking `(Recommended)` on the simplest, safest option.

---

## 2. 4-Tier Enforcement Pyramid

Enforce all constraints as high up this structural pyramid as possible rather than writing prose warnings:

| Level | Enforced Rule | Mechanism |
| :--- | :--- | :--- |
| **Tier 1 (Architecture)** | Zero central merge conflicts for routes/views | `import.meta.glob("../src/modules/*/routes.ts")` in `api/index.ts` & `entry.tsx` in `app/main.tsx` |
| **Tier 2 (Lint)** | Cross-module encapsulation (`../<module>/public.ts` only) | `no-restricted-imports` in `eslint.config.js` (`src/modules/**/*.{ts,tsx}`) |
| **Tier 2 (Lint)** | Browser views isolated from DB/service (`drizzle-orm`, `schema.ts`) | `no-restricted-imports` in `eslint.config.js` (`src/modules/*/views/**/*.{ts,tsx}`) |
| **Tier 2 (Lint)** | No `process.env` in browser/worker runtime | `no-restricted-properties` in `eslint.config.js` |
| **Tier 2 (Types)** | Compile-time domain exhaustiveness & Cloudflare bindings | `cf workers types` + `tsc --noEmit` (`strict: true`) |
| **Tier 3 (Tests)** | Domain state transitions, math invariants, and refusal codes | `vitest` unit tests in `src/modules/*/model/` and `service/` |
| **Tier 4 (Harness)** | End-to-end user browser workflows | Playwright (`pnpm test:e2e`) and User-POV feature guides in `docs/features/` |

---

## 3. Verification & Staging

1. Run `pnpm check` (`cf workers types`, `tsc --noEmit`, `eslint`, `vitest`) after code changes.
2. Maintain the feature map in `docs/features/` whenever user-visible browser workflows change.
