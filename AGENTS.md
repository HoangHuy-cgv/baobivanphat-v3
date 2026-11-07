# Workspace Policy & Agent Contract (Bao bi Van Phat)

Single source of truth for repository operational contracts, domain rigor (`pstack`), and verification standards.
Module code conventions are strictly owned by [`src/modules/AGENTS.md`](src/modules/AGENTS.md).

---

## 1. Core Engineering Rigor (Lauren Tan `pstack` & Musk Minimalism)

1. **Subtract Before You Add (`subtract-before-you-add`)**:
   * Build strictly for real factory scale: 5–10 staff, processing 1–10 orders/day.
   * Delete dead code, unused branches, speculative wrappers, and obsolete documentation before adding new logic.
2. **Model the Domain First (`model-the-domain`)**:
   * Encode business rules in pure algebraic data types and finite state machines in `src/modules/<name>/model/`.
   * Make invalid states unrepresentable: use discriminated tagged unions (`{ state: 'draft' } | { state: 'sale' } | { state: 'cancel' }`). Multiple independent boolean flags are forbidden.
3. **Boundary Discipline ("Parse, don't validate")**:
   * Validate and narrow external inputs (HTTP payloads, query parameters, D1 rows) once at system boundaries (`routes.ts`).
   * Trust TypeScript types internally inside `service/` and `model/`. Never use `as` type assertions to bypass the compiler.
4. **Attack the Premise (`attack-the-premise`)**:
   * When multiple fixes fail or architecture complexity spirals, question and discard the common assumption they all share.
5. **Migrate Callers Then Delete Legacy APIs (`migrate-callers-then-delete-legacy-apis`)**:
   * Never leave old and new patterns side-by-side or create temporary compatibility shims.
   * Migrate all callers and delete legacy code/tables/documents in the same atomic commit.
6. **Empirical Proof Before Claims (`prove-it-works`)**:
   * Trust before scale. Verification precedes completion claims.
   * Every change must be proven with executable unit tests, types, and liveness checks; never claim completion without evidence.
7. **Say the Goal, Not the Ceremony (`minimize-reader-load`)**:
   * Cut conversational fluff, PRD ceremonies, and reflexive praise ("No glazing"). Lead with defects, invariants, and empirical verification checks.

---

## 2. Operating Boundaries (User Policy)

1. **Identifiers English, UI Vietnamese**:
   * Database columns, code identifiers, API routes, and specs are 100% English.
   * User-facing UI labels, error toasts, and button texts are strictly Vietnamese, mapped via [docs/business/glossary.md](docs/business/glossary.md).
2. **Clarification Gate**:
   * Search `docs/business/`, `docs/decisions.tsv`, and existing code before asking questions.
   * Ask **only** when a real business rule, financial balance, or user refusal is missing or contradictory. Decide schema, file layout, and API shape yourself.
   * Batch questions into one turn with 2–4 concrete situation options, marking `(Recommended)` on the simplest, safest option.

---

## 3. 4-Tier Enforcement Pyramid (`encode-lessons-in-structure`)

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

## 4. Verification

1. Run `pnpm check` (`cf workers types`, `tsc --noEmit`, `eslint`, `vitest`) after code changes.
2. Maintain the feature map in `docs/features/` whenever user-visible browser workflows change.
