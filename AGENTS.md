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
  * Accept ONLY exit code `0`, an explicit database state transition, or an expected refusal response as proof.
  * *(Source: `cursor/plugins/pstack/skills/prove-it-works/SKILL.md`)*
* **Never Block on the Human (`never-block-on-the-human`)**:
  * Proceed autonomously on all reversible work (coding, refactoring, fixing bugs, writing tests) without asking "should I do X?". Do X, explain why ("Proceed, then present").
  * Irreversible actions (destructive schema migrations, dropping tables, force-pushing shared branches) require explicit Operator confirmation with a clear `(Recommended)` default option.
  * *(Source: `cursor/plugins/pstack/skills/never-block-on-the-human/SKILL.md`)*
* **Ship by Commit (`ship-by-commit`)**:
  * A green gate is not a delivery. Commit each verified unit as it lands.
  * One intent per commit. The commit message states *why*, not what the diff already shows.
  * Never commit a red gate, a working file, or two intents at once.
  * *(Source: `cursor/plugins/pstack/skills/ship-by-commit/SKILL.md`)*
* **Subtract Before You Add (`subtract-before-you-add` & `laziness-protocol`)**:
  * Sequence subtraction before addition. Prune dead code, obsolete shims, and unused wrappers first.
  * Minimize the diff. Make the smallest atomic change that solves the problem (YAGNI).
  * *(Source: `cursor/plugins/pstack/skills/subtract-before-you-add/SKILL.md`)*
* **Attack the Premise (`attack-the-premise`)**:
  * When multiple fixes sharing one premise fail the same gate, suspect the premise immediately, not the fixes.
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
   * Modules auto-mount via `import.meta.glob` (`api/index.ts`, `app/main.tsx`). Do not maintain central God-files (>400 lines) or shared registries.
2. **Import Boundaries (1-Way Dependency)**:
   * Cross-module imports must stay on `../<module>/public.ts` (enforced by ESLint `no-restricted-imports`).
   * Browser views cannot import `drizzle-orm`, `schema.ts`, or `service/` directly (enforced by ESLint).
   * Pure domain `model/` cannot import UI views, `.tsx`, or platform barrel files (enforced by ESLint).
3. **Single Writer**:
   * Each durable state / table is owned and written by exactly one module (`schema.ts` + `service/`).
4. **Typed Host Boundary**:
   * Host interactions (`fetch`, KV, storage, platform bindings) must go through typed clients or host adapters, never scattered raw calls across views or pure domain models.

### 2.2 Hard Bans
1. **Ban `useEffect`**:
   * Banned for state synchronization and derived state. Derive state during render or pure calculators; trigger side effects in user event handlers.
   * Enforced mechanically by ESLint `no-restricted-syntax`.
2. **Ban Narrative Comments**:
   * No historical narratives, changelogs, or `// TODO: refactor` comments. Code must be self-explanatory.
   * Only public API contracts, legal notices, or unavoidable third-party workarounds may carry comments.
3. **Ban Bypass Mechanisms**:
   * Never use `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, or `git commit --no-verify`. Never delete or weaken failing tests to fake completion.

---

## 3. Verification Loops

| Command | What it runs | When to run |
| :--- | :--- | :--- |
| `pnpm check` | `cf workers types`, `tsc --noEmit`, `eslint`, `vitest` | Inner loop: run after every change before claiming done |
| `pnpm test` | `vitest run` | Targeted unit test run |
| `pnpm test:e2e` | Playwright E2E suite via `scripts/run-e2e.mjs` | Outer loop: run when modifying browser workflows or user interactions |

Only exit code `0` confirms completion.

---

## 4. Repository Standards & Operator Governance

1. **Operator Governance & Language Boundary**:
   * Address the operator as **"Sếp"**, refer to yourself as **"em"**.
   * Converse with the operator in **Vietnamese** (Main Agent only).
   * All inter-agent communication (prompts to subagents, subagent replies, and inter-agent messages) must be strictly in **English**. Subagents never converse directly with the operator.
   * Write all code, tests, commit messages, and technical documentation strictly in **English**.
   * User-facing labels, toasts, and UI buttons are Vietnamese, mapped in [`docs/business/glossary.md`](docs/business/glossary.md).
2. **Universal Prohibitions (Hard Guardrails)**:
   * **No Destructive Database Actions**: Never drop tables, truncate persistent storage, or run destructive migrations without explicit Operator approval.
   * **No Speculative Shims**: Never leave legacy and new patterns running side-by-side. Migrate callers and delete legacy code in the same atomic change.
3. **Context Order**:
   * Resolve questions from [`docs/business/`](docs/business/) first, then [`docs/decisions.tsv`](docs/decisions.tsv), then [`docs/tech/`](docs/tech/), then source code.
4. **Feature Map & Live Proof**:
   * Every shipped flow maintains a file in `docs/features/` with four sections: `Sub-features`, `How to get to it (user POV)`, `Driving it with Playwright`, and `Gotchas`.
   * Screenshots and evidence land in `test-results/evidence/`.
