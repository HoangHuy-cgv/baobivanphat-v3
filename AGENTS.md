# Repository Agent Policy — Bao Bi Van Phat v3

Operational contracts, architectural rules, and verification standards for Bao Bi Van Phat v3.
Grounded strictly in Lauren Tan's verified engineering principles (`cursor/plugins/pstack`) and the Dune Framework.
Every rule that can be checked by a machine is enforced mechanically via compiler, ESLint, or tests.

---

## 1. Operating Principles (Lauren Tan — `pstack`)

* **Encode Lessons in Structure (`encode-lessons-in-structure`)**:
  * "If the fix is structural, only use the structural fix. The instruction is the symptom."
  * Rules must be enforced mechanically by TypeScript (`strict: true`), ESLint AST rules, or Vitest. Prose instructions are the last resort.
  * *(Source: `cursor/plugins/pstack/skills/encode-lessons-in-structure/SKILL.md`)*
* **Empirical Verification Before Claims (`prove-it-works`)**:
  * Verify task completion directly using real commands. Never infer completion from self-reports or timestamps.
  * Only exit code `0` is acceptance.
  * *(Source: `cursor/plugins/pstack/skills/prove-it-works/SKILL.md`)*
* **Never Block on the Human (`never-block-on-the-human`)**:
  * Reversible work (coding, refactoring, fixing bugs, writing tests) proceeds autonomously without blocking.
  * Irreversible actions (destructive schema migrations, dropping tables, force-pushing shared branches) require explicit Operator confirmation.
  * *(Source: `cursor/plugins/pstack/skills/never-block-on-the-human/SKILL.md`)*
* **Ship by Commit (`ship-by-commit`)**:
  * A green gate is not a delivery. Commit each verified unit as it lands.
  * One intent per commit. The commit message states *why*, not what the diff already shows.
  * *(Source: `cursor/plugins/pstack/skills/ship-by-commit/SKILL.md`)*
* **Subtract Before You Add (`subtract-before-you-add`)**:
  * Sequence subtraction before addition. Prune dead code, obsolete shims, and unused wrappers first.
  * Make the smallest atomic change that solves the problem (YAGNI).
  * *(Source: `cursor/plugins/pstack/skills/subtract-before-you-add/SKILL.md`)*
* **Attack the Premise (`attack-the-premise`)**:
  * When multiple fixes sharing one premise fail the same gate, suspect the premise, not the fixes.
  * *(Source: `cursor/plugins/pstack/skills/attack-the-premise/SKILL.md`)*

---

## 2. Dune Architecture Policies

Architectural rules derived from Lauren Tan's public Dune specifications *(Sources: Talk "2,500 PRs last month", 21/09/2026; Workshop Maven, 12/08/2026)*:

### 2.1 Structure & Module Shape
Each feature lives isolated in `src/modules/<name>/`. Dynamic discovery mounts modules automatically without central registries:

```
src/modules/<name>/
  routes.ts   HTTP boundary (parse input, invoke service, return refusals; auto-mounted in api/index.ts)
  entry.tsx   Browser route table (auto-mounted in app/main.tsx)
  schema.ts   Drizzle tables owned by this module (single writer)
  model/      Pure domain: tagged unions, state machines, math formulas (ZERO DB/HTTP/UI imports)
  service/    Database operations, transaction boundaries, storage calls
  views/      React screens; no DB (drizzle-orm) or service imports
  public.ts   Explicit cross-module contract (the ONLY file other modules may import)
```

1. **Feature Isolation & Dynamic Discovery**:
   * Modules auto-mount via `import.meta.glob` (`api/index.ts`, `app/main.tsx`). Do not maintain central God-files or registries.
2. **Import Boundaries (1-Way Dependency)**:
   * Cross-module imports must stay on `../<module>/public.ts` (enforced by ESLint `no-restricted-imports`).
   * Browser views cannot import `drizzle-orm`, `schema.ts`, or `service/` directly (enforced by ESLint).
   * Pure domain `model/` cannot import UI views, `.tsx`, or platform barrel files (enforced by ESLint).
3. **Single Writer**:
   * Each durable state / table is owned and written by exactly one module (`schema.ts` + `service/`).

### 2.2 Hard Bans
1. **Ban `useEffect`**:
   * Banned for state synchronization and derived state. Derive state during render or pure calculators; trigger side effects in user event handlers.
   * Enforced mechanically by ESLint `no-restricted-syntax`.
2. **Ban Narrative Comments**:
   * No historical narratives, changelogs, or `// TODO: refactor` comments. Code must be self-explanatory.
   * Only public API contracts, legal notices, or unavoidable third-party workarounds may carry comments.
3. **Ban Bypass Mechanisms**:
   * Never use `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, or `git commit --no-verify`.

---

## 3. Verification Loops

| Command | What it runs | When to run |
| :--- | :--- | :--- |
| `pnpm check` | `cf workers types`, `tsc --noEmit`, `eslint`, `vitest` | Inner loop: run after every change before claiming done |
| `pnpm test` | `vitest run` | Targeted unit test run |
| `pnpm test:e2e` | Playwright E2E suite via `scripts/run-e2e.mjs` | Outer loop: run when modifying browser workflows or user interactions |

Only exit code `0` confirms completion.

---

## 4. Repository Standards

1. **Policy Inheritance**: Universal governance, operator address ("Sếp" / "em"), and hard guardrails inherit from [Workspace Policy](../../../AGENTS.md).
2. **Language**: Code identifiers, database columns, API routes, and documentation are strictly English. User-facing labels, toasts, and UI buttons are Vietnamese, mapped in [`docs/business/glossary.md`](docs/business/glossary.md).
3. **Context Order**: Resolve questions from [`docs/business/`](docs/business/) first, then [`docs/decisions.tsv`](docs/decisions.tsv), then [`docs/tech/`](docs/tech/), then source code.
4. **Feature Map**: Every shipped flow maintains a file in `docs/features/` with four sections: `Sub-features`, `How to get to it (user POV)`, `Driving it with Playwright`, and `Gotchas`. Screenshots land in `test-results/evidence/`.
