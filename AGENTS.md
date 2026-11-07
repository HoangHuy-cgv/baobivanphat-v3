# Workspace Agents Contract (Minimalist & Lauren Tan `pstack` Edition)

Follow [`src/modules/AGENTS.md`](src/modules/AGENTS.md) for module shape, domain modeling, and UI-first delivery contracts.

---

## 1. Core Principles (Musk Algorithm + Lauren Tan `pstack`)

1. **Question & Delete First (`subtract-before-you-add`)**:
   * Build strictly for real factory scale (5–10 staff, 1–10 orders/day).
   * Delete dead code, speculative wrappers, unused branches, and obsolete documentation before adding new code.
2. **Model the Domain First (`model-the-domain`)**:
   * Express business rules as pure algebraic data types and explicit finite state machines in `src/modules/<name>/model/`.
   * Make invalid states unrepresentable: use discriminated tagged unions instead of bags of optional boolean flags.
3. **Boundary Discipline (`boundary-discipline` / "Parse, don't validate")**:
   * Validate and narrow external inputs (HTTP payloads, query parameters, D1 rows) once at system boundaries (`routes.ts`).
   * Trust TypeScript types internally inside `service/` and `model/`.
   * Never use `as` type assertions to bypass compiler errors.
4. **Migrate Callers Then Delete Legacy APIs (`migrate-callers-then-delete-legacy-apis`)**:
   * Never leave old and new patterns side-by-side or create temporary compatibility shims.
   * In a refactor, migrate all callers and delete the legacy API/table/document in the same atomic commit.
5. **Identifiers English, UI Vietnamese (`identifiers-english-ui-vietnamese`)**:
   * Code identifiers, schemas, database tables, and technical specs stay 100% in English.
   * UI labels, error toast banners, and buttons stay strictly in Vietnamese, mapped via [docs/business/glossary.md](docs/business/glossary.md).
6. **Empirical Proof Before Claims (`prove-it-works`)**:
   * Trust before scale. Verification precedes completion claims.
   * Report executed checks, refusal cases verified, and test outputs; never dump raw stack traces or unverified assertions.

---

## 2. 4-Tier Enforcement Pyramid (`encode-lessons-in-structure`)

When a bug occurs or a rule is established, push enforcement as high up this pyramid as structurally possible rather than writing prose warnings:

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

## 3. Clarification Gate

1. Search `docs/business/`, `docs/decisions.tsv`, and existing code before asking questions.
2. Ask **only** when a real business rule is missing or contradictory (who acts, what happens to money/stock, what refusal message the user sees). Decide schema, file layout, and API shape yourself.
3. Batch questions into one turn with 2–4 concrete situation options and mark `(Recommended)` on the simplest, safest option.

---

## 4. Verification & Git Staging

1. Run `pnpm check` (`cf workers types`, `tsc --noEmit`, `eslint`, `vitest`) after all code changes.
2. Run `pnpm test:e2e` or drive affected screens via `docs/features/README.md` (`node scripts/control-v3.mjs`) when modifying user-facing workflows.
3. **Maintain the Feature Map**: Update the matching `docs/features/<feature>.md` in the same change whenever routes, `data-testid` hooks, or user-visible flows change.
4. **Explicit Staging Only**: Stage explicit file paths (`git add -- <path>...`); never run `git add -A` or `git add .`.
