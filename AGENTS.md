# Repository Agent Policy — Bao Bi Van Phat v3

Every rule a machine can check lives in a command. This file carries only what a machine cannot judge: blast-radius triage, delegation authority, reporting honesty, and the module shape. Run `pnpm check` before claiming anything is done.

UI component details and design tokens live in [`docs/tech/module-spec.md`](docs/tech/module-spec.md).

---

## 1. Verification loops

| Command | What it runs | Proves |
| :--- | :--- | :--- |
| `pnpm sweep` | `scripts/discipline-sweep.mjs` | the 12 mechanical discipline rules below |
| `pnpm check` | sweep, `cf workers types`, `tsc --noEmit`, `eslint`, `vitest` | the inner loop; CI runs it on every PR and on `main` |
| `pnpm test` | `vitest run` | unit tests alone, for a targeted rerun |
| `pnpm test:e2e` | `scripts/run-e2e.mjs` + Playwright on a real dev server | the outer loop: a user flow in a browser |

Only exit code `0` is acceptance. `pnpm check` runs the sweep first, so a discipline violation fails the same gate that typechecks the code.

**Delivery.** A green gate is not a delivery. Commit the unit that passed, one intent per commit, with a message that states why. Do not wait to be asked. Working trails stay in `.audit/` and out of git.

---

## 2. Enforcement map

Tier order matters. A constraint belongs at the highest tier that can hold it; prose is the last resort, never the first.

| Tier | Constraint | Enforced by | Failure signal |
| :--- | :--- | :--- | :--- |
| **1 Architecture** | A module mounts itself through `import.meta.glob` (`api/index.ts`, `app/main.tsx`); one module is the single writer of a table; `public.ts` is the only cross-module door | the mount code and `schema.ts` ownership | review finding |
| **2 Lint/CLI** | Cross-module imports stay on `../<module>/public.ts` | `eslint` `no-restricted-imports` | exit 1 |
| **2 Lint/CLI** | Views import no `drizzle-orm`, `service/`, or `schema.ts` | `eslint` `no-restricted-imports` | exit 1 |
| **2 Lint/CLI** | No `process.env` in browser or worker code | `eslint` `no-restricted-properties` | exit 1 |
| **2 Lint/CLI** | No `as` on external data: `as unknown`, `as never`, `as unknown as`, `as` on `.json()` or a D1 row field, naked `as string` in `service/` | `pnpm sweep` rules `cast-*` | exit 1 |
| **2 Lint/CLI** | `model/` cannot widen a validated code prefix to `string`, or a lifecycle `status` / audit `entity` to `string` | `pnpm sweep` rules `model-loose-*` | exit 1 |
| **2 Lint/CLI** | `model/` cannot import `public.ts` or a `.tsx` (it drags React and `kit.css` into worker and Playwright chains) | `pnpm sweep` rule `model-imports-ui-barrel` | exit 1 |
| **2 Lint/CLI** | An HTTP failure cannot collapse into `[]`, and a view cannot invent `0` for a domain number | `pnpm sweep` rules `mask-empty-on-error`, `view-nullish-money` | exit 1 |
| **2 Lint/CLI** | Domain exhaustiveness, Cloudflare bindings, `strict` | `cf workers types` + `tsc --noEmit` | exit 1 |
| **3 Tests** | State transitions, money invariants, refusal codes | `vitest` in `model/` and `service/` | exit 1 |
| **3 Tests** | A user flow end to end | Playwright in `tests/e2e/` | exit 1 |
| **4 Judgment** | Fix now or note a follow-up | §3.1, this file | escalation |
| **4 Judgment** | Who may claim what | §3.2, this file | evidence rejected |
| **4 Judgment** | What a handover must disclose | §3.3, this file | handover returned |

If a constraint in this table can be bypassed with a comment, the mechanism is wrong. Fix the mechanism, not the prose (`encode-lessons-in-structure`).

The sweep is a gate, not a proof. It matches 12 text patterns, so a missing parse call, a non-exhaustive switch, or a screen that hides a refusal passes it. The re-audit, not the gate, is what closes a finding.

---

## 3. Judgment calls

### 3.1 Blast-radius triage: fix now or note

Fix in the same change, no exception:

- the kernel or a shared parse path (`platform/model/decode.ts`, `platform/views/read-json.ts`, a module `decode.ts`),
- auth, permission, or lockout logic, where a fail-open compromises the whole system,
- any fault that turns a failure into success or empty (`[]`, `?? 0`, a default that reads as "no data"),
- money, order state, or a value a CHECK constraint depends on.

Write a follow-up note instead when the fix is a one-way door on data this run cannot inspect:

- a `schema.ts` migration or CHECK constraint against production rows,
- dropping a column, a table, or a document type.

Example already on the books: `access.employee.status` has a domain union and a read-time parse, but no CHECK. Adding one is a migration against data nobody inspected, so it stays a note. The note names the file, the exact change, and the trigger that makes it safe.

Never leave a residual implicit, and never soften a rule to make the gate green.

### 3.2 Main agent vs subagent authority

- The main agent owns the brief, writes the done predicate, splits the work, and arbitrates. It accepts evidence; it does not re-derive every line it can delegate.
- A subagent runs its own check with the CLI lever (`pnpm sweep`, `pnpm test`, the narrower command that proves its slice) and returns the command, the exit code, and the artifact path. A claim without a rerunnable command is not evidence.
- The main agent accepts only evidence it can rerun itself. On a miss, send the unit back with the failing command, not a prose description.

A pass on someone else's word is how a green board hides a red system.

### 3.3 Reporting honesty (zero glazing)

Every handover states three things:

1. What changed, with the command, the exit code, and the artifact that proves it.
2. **Deliberately not done (Điều cố ý không làm).** The scope that was skipped and why: a one-way door, an untouchable production table, a design bakeoff that would be over-engineering, a surface the harness cannot drive.
3. **Limits of the verification gate (Giới hạn của cổng kiểm chứng).** What the gates cannot see. `pnpm sweep` matches text, Playwright covers the flows it has a spec for, and a unit test covers the invariant someone thought to write.

A green gate is the floor, not the finish line.

---

## 4. Module shape

```
src/modules/<name>/
  routes.ts   HTTP boundary (parse input, call the service, return the refusal)
  entry.tsx   browser route table
  schema.ts   Drizzle tables this module owns and is the only writer of
  model/      pure domain: tagged unions, state machines, money math (zero DB/HTTP I/O)
  service/    DB reads/writes, transaction boundaries, storage calls
  views/      React screens; no DB or service import
  public.ts   the explicit cross-module contract (the only file another module may import)
```

`model/` is where impossible states stop existing. A lifecycle is one tagged union, not several booleans that can disagree. Every value crossing into the system is parsed once, at the boundary that owns it; inside the system the compiler is trusted.

---

## 5. Repository standards

1. **Policy inheritance.** Universal governance, autonomy rules, and hard safety guardrails inherit from the workspace policy at [`../../../AGENTS.md`](../../../AGENTS.md). Do not restate, weaken, or contradict them here.
2. **Language.** Code identifiers, DB columns, API routes, and documentation are English. User-facing labels, toasts, and button text are Vietnamese, mapped in [`docs/business/glossary.md`](docs/business/glossary.md).
3. **Context order.** Resolve a question from `docs/business/` first, then [`docs/decisions.tsv`](docs/decisions.tsv), then [`docs/tech/stack.md`](docs/tech/stack.md) and [`docs/tech/module-spec.md`](docs/tech/module-spec.md), then the source.
4. **Feature map.** Every shipped flow gets a file under `docs/features/` with four sections: `Sub-features`, `How to get to it (user POV)`, `Driving it with Playwright`, `Gotchas`. Screenshot evidence lands in `test-results/evidence/`.
