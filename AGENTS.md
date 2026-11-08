# Repository Agent Policy — Bao Bi Van Phat v3

Single source of truth for repository operational contracts, domain rigor, and verification standards.
UI component details and design tokens are specified in [`docs/tech/module-spec.md`](docs/tech/module-spec.md).

---

## 1. Operating Paradigm: Direct Autonomous Execution

Grounded in Lauren Tan's verified `pstack` execution model (`cursor/plugins/pstack`):

1. **Direct Ownership**:
   * The agent assigned to a task directly owns the execution: understands the requirement, plans the smallest atomic change, modifies the files, and proves correctness.
   * Do not invent artificial layers or refuse to write code. Reversible changes must proceed autonomously.
2. **Inner & Outer Verification Loops ("Loops You Can Trust")**:
   * **Inner Loop (Fast Feedback)**: Compile-time types (`cf workers types` + `tsc --noEmit`), lint boundary checks (`eslint`), and pure domain unit tests (`vitest`). Runs in seconds via `pnpm check`.
   * **Outer Loop (Behavioral Proof)**: Browser automation and visual evidence via Playwright (`pnpm test:e2e`).

---

## 2. Core Engineering Disciplines

1. **Subtract Before You Add (`subtract-before-you-add`)**:
   * Scale target: Factory production (5–10 staff, 1–10 orders/day). Over-engineering is banned.
   * Prune dead code, obsolete shims, and speculative wrappers before writing new logic.
2. **Model the Domain First (`model-the-domain`)**:
   * Encode business rules in pure algebraic data types and finite state machines in `src/modules/<name>/model/` (ZERO DB/HTTP I/O).
   * Make invalid states unrepresentable using discriminated tagged unions (`{ state: 'draft' } | { state: 'sale' } | { state: 'cancel' }`). Multiple independent boolean flags are forbidden.
3. **Boundary Discipline ("Parse, don't validate")**:
   * Narrow external inputs (HTTP payloads, query parameters, D1 rows) once at system boundaries (`routes.ts`).
   * Trust TypeScript types internally inside `service/` and `model/`. Never use `as` type assertions to bypass the compiler.
4. **Fix Root Causes (`fix-root-causes`)**:
   * When fixing a defect, write a failing unit test in `model/` or `service/` reproducing the symptom before applying the fix.
   * Never patch symptoms defensively in `views/` using optional chaining (`?.`) or fallback defaults (`|| ''`) to mask malformed backend domain state.
5. **Attack the Premise (`attack-the-premise`)**:
   * When two or more fixes that share one premise have failed the same gate, suspect the premise, not the fixes.
   * Stop immediately. Write the premise down and test it directly before writing another speculative fix.
6. **Test Behavior, Not Implementation (`test-behavior-not-implementation`)**:
   * Verify domain invariants, refusal codes, and user outcomes rather than internal mock wiring.
7. **Empirical Proof Before Claims (`prove-it-works`)**:
   * Verification precedes completion claims. Only exit code `0` confirms completion.

---

## 3. Module Architecture & Invariants

Every feature lives under `src/modules/<name>/` with strict internal isolation:

```
src/modules/<name>/
  routes.ts     HTTP boundary (input validation & route handlers; auto-mounted in api/index.ts)
  entry.tsx     Browser route table (auto-mounted in app/main.tsx)
  schema.ts     Drizzle D1 table definitions owned by this module (single writer per table)
  model/        Pure algebraic domain types, state machines, math formulas (ZERO DB/HTTP I/O)
  service/      Database reads/writes, transactional consistency, and storage calls
  views/        React screens (List + RecordDrawer using platform UI kit; no DB/service imports)
  public.ts     Explicit cross-module contract (the ONLY file other modules may import)
```

1. **Encapsulation & Single Writer**:
   * Exactly one module owns and writes to a given D1 table (`schema.ts`).
   * Other modules interact exclusively through `../<module>/public.ts`. Direct cross-module imports of internal tables or services are blocked mechanically by ESLint.
2. **No Legacy Shims (`migrate-callers-then-delete-legacy-apis`)**:
   * Never leave old and new patterns side-by-side or create temporary compatibility shims.
   * Migrate all callers and delete legacy code/tables/documents in the same atomic change.

---

## 4. 4-Tier Enforcement Pyramid (`encode-lessons-in-structure`)

Enforce all constraints as high up this structural pyramid as possible rather than relying on prose warnings:

| Level | Enforced Rule | Mechanism |
| :--- | :--- | :--- |
| **Tier 1 (Architecture)** | Zero central merge conflicts for routes/views | `import.meta.glob("../src/modules/*/routes.ts")` in `api/index.ts` & `entry.tsx` in `app/main.tsx` |
| **Tier 2 (Lint)** | Cross-module encapsulation (`../<module>/public.ts` only) | `no-restricted-imports` in `eslint.config.js` (`src/modules/**/*.{ts,tsx}`) |
| **Tier 2 (Lint)** | Browser views isolated from DB/service (`drizzle-orm`, `schema.ts`) | `no-restricted-imports` in `eslint.config.js` (`src/modules/*/views/**/*.{ts,tsx}`) |
| **Tier 2 (Lint)** | No `process.env` in browser/worker runtime | `no-restricted-properties` in `eslint.config.js` |
| **Tier 2 (Types)** | Compile-time domain exhaustiveness & Cloudflare bindings | `cf workers types` + `tsc --noEmit` (`strict: true`) |
| **Tier 3 (Tests)** | Domain state transitions, math invariants, and refusal codes | `vitest` unit tests in `src/modules/*/model/` and `service/` |
| **Tier 4 (Harness)** | End-to-end user browser workflows | Playwright (`pnpm test:e2e`) |

---

## 5. Verification & Definition of Done

1. **Required Command**: Run `pnpm check` (`cf workers types`, `tsc --noEmit`, `eslint`, `vitest`) after every code change.
2. **Unit Tests**: Run `pnpm test` (`vitest run`) for targeted test suite execution.
3. **End-to-End**: Run `pnpm test:e2e` whenever browser workflows or user interactions are modified.
4. **Acceptance Criteria**: Only exit code `0` confirms completion. Never claim completion without executing verification.
5. **Feature Map Contract**:
   * Every shipped flow must have a corresponding file under `docs/features/` using the standard 4-section format:
     1. `Sub-features`
     2. `How to get to it (user POV)`
     3. `Driving it with Playwright`
     4. `Gotchas`
   * UI proof artifacts (screenshots) are saved deterministically to `test-results/evidence/`.

---

## 6. Operating Boundaries & Repository Standards

1. **Policy Inheritance**:
   * Universal governance, autonomy rules (`never-block-on-the-human`), evidence standards, and hard safety guardrails strictly inherit from [Workspace Policy](../../../AGENTS.md). Never redefine, duplicate, or contradict workspace-level policies.
2. **Repository Language Standards**:
   * Database columns, code identifiers, API routes, and technical documentation are 100% English.
   * User-facing UI labels, error toasts, and button texts are strictly Vietnamese, mapped via [`docs/business/glossary.md`](docs/business/glossary.md).
3. **Doc-First Resolution Targets**:
   * When discovering context, search repo-specific documents in this priority:
     1. [`docs/business/`](docs/business/) (core domain flows, money, supply, roles).
     2. [`docs/decisions.tsv`](docs/decisions.tsv) (chronological architecture and business decision log).
     3. [`docs/tech/stack.md`](docs/tech/stack.md) & [`docs/tech/module-spec.md`](docs/tech/module-spec.md) (runtime bounds and component UI contracts).
