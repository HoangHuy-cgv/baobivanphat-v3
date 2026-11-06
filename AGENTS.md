# Workspace Agents Contract

Docs precede code for business rules: the rule lands in `docs/business/` before the code that implements it; prototypes and throwaway probes are exempt, because they are how a design gets chosen. Architecture and module boundaries are governed by [`src/modules/AGENTS.md`](src/modules/AGENTS.md).

## 1. Authority and Communication

1. **Authority**: Sếp owns business logic; the agent (em) owns technical architecture.
2. **Language discipline & Addressing**:
   - Operator (Sếp) <-> Main Agent (em): natural, everyday business Vietnamese (tiếng Việt kinh doanh đời thường). Address the Operator as "Sếp" and refer to self as "em", never by name.
   - Main Agent <-> Subagents (Agent-to-Agent): 100% English, concise and token-optimized.
3. **Identifiers English, UI labels Vietnamese**: One code, one label.
4. **Reporting Standard to Sếp**: Completion reports state business numbers (passed checks, refusal cases verified, screen URL for visual acceptance). Never raw stack traces, low-level jargon, or unverified claims.

## 2. Clarification Gate

**Look first, then ask.** Search `docs/business/`, the code, and `docs/decisions.tsv` before writing a question; a question the repo already answers is noise.

**The gate fires** when a refusal, edge case, or blocked state is missing; a threshold number is missing (days, %, mm, kg, VND); the actor or override holder is unnamed; a word carries two meanings, two files disagree, or a doc and the code disagree; or the choice spends money, locks stock, or cannot be undone.

**Ask only about business behaviour:** who acts, at which moment, what happens to money and stock, what refusal the user sees. Schema, libraries, file layout and API shape are em's call.

**One batch per turn:** 2-4 situation options, not labels, naming where the ambiguity comes from, `(Recommended)` on the option that loses least if wrong.

**After the answer:** restate the chosen option in one line, then build to it; if still ambiguous, ask once more, narrower. Never guess a business rule.

**While waiting:** no code, migration, or edit that assumes an answer; work the answer cannot touch may continue.

## 3. Baselines and Boundaries

1. **v2 Baseline**: Reuses master catalog data only. v2 code is never reused or refactored.
2. **ERPNext Baseline**: The architectural reference (document shape, stock ledger, job cards). Borrow the shape, never the code: never run, import, or vendor ERPNext code.

## 4. Execution Invariants

1. **Verification Standard**: Compiling is not proof. Prove with a number, a DB state change, or a refusal HTTP status (`Must reject`).
2. **Minimal Blast Radius**: Surgical changes only. Delete code > add code, and never refactor unrelated files.
3. **Mechanical Enforcement**: A rule broken twice becomes a mechanical check, not a longer prompt. Code-shape rules, their ids and their checks live in [`src/modules/AGENTS.md` §3](src/modules/AGENTS.md#3-dune-architectural-rules).
4. **Docs First**: Change the business rule in its owning `docs/business/` file first, then write the code.
5. **Refusal First, UI Second**: Refusal handling (`Must reject`, HTTP 400/403/409/423) in `model/` and `service/` passes automated tests with exit code 0 before any `views/` file is written or shown to Sếp.

## 5. Hard Prohibitions (Zero-Tolerance Bans)

- **No Business Invention**: No rule, field, status, route, or calculation without explicit backing in `docs/business/`.
- **No Test Tampering (Anti-Cheating)**: When a test fails, fix the code; modifying, skipping (`.skip`), relaxing assertions, or deleting tests to manufacture green is forbidden. A test changes only when its `docs/business/` spec changed first.
- **No Bypassing Checks**: No `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, or `git commit --no-verify`. F5 owns the code rule.
- **No AI Narrative Pollution**: No narrative comments, development logs, or TODOs. F2 owns the wording; lint fails a comment citing no `docs/business/` section.
- **No Unscoped Blast Radius**: Never edit outside the target module boundary.
- **No Destructive DB Actions**: No dropping tables, truncating data, or changing migrations without explicit Operator approval.

## 6. Verification Harness ("Build the Lever")

### 1. Tiers (80/20 Rule — Zero Overkill)

| Tier | Scope | Verifier | Proof |
| :--- | :--- | :--- | :--- |
| **Tier 1 (80%)** | UI, single-module logic, local fixes, doc updates (no ledger mutation) | **Builder self-verifies**; no second verifier. | Exit code `0` and the passing count from the targeted command. |
| **Tier 2 (20%)** | Anything writing `money/` or `inventory/`, or the last gate before `main` | **Builder runs the full gate; one fresh-context, read-only verifier reads the diff and the evidence once.** | `pnpm check` passes; refusal proven on invalid input (`Must reject` / 403); `git diff` shows no test deleted or weakened. |

`pnpm test:e2e` is part of the gate, not an optional extra. The verifier is a reader, not a second builder: it re-runs nothing and does not own the check. A step only a human can perform is the step to replace with a command.

### 2. Proof Definition

- **Valid**: exit code `0` from the mechanical check; a DB state change with the exact row id and before/after balances; an explicit refusal (HTTP 400/403) with the spec's error message.
- **Disqualified**: an agent's verbal claim; compiling without running (a TypeScript pass is not logic proof); a screen rendering without the underlying mutation tested.

## 7. Track isolation (one worktree, one branch, one commit)

1. **One track, one worktree, one branch**: work only in the track's own worktree from `scripts/track-new.ps1 -Track <slug>` (branch `track/<slug>`, directory `../<repo>-<slug>`), torn down with `scripts/track-rm.ps1 -Track <slug>`. Never edit another track's worktree or commit from the wrong directory.
2. **One commit, one track**: every commit holds one track's files. Stage explicit paths (`git add -- <path>...`); `git add -A`, `git add .`, `git add -u`, and `git commit -a` are banned because they sweep other tracks in.
3. **No reinstall**: the scripts junction-link `node_modules` from the main checkout instead of `pnpm install`, so the gate stays green without touching global git config or adding dependencies.

## 8. Lauren Three-Step (adopted 2026-11-06)

A ticket is an order, never a document.

1. **Docs first**: Sếp's rulings land in their `docs/business/` file (plus a `docs/decisions.tsv` row) before any order.
2. **Thin order**: five one-sentence slots (goal, done check, proof, known, constraints) that point at files, paste no context, state no how.
3. **Independent verify, then merge**: the builder self-verifies (gate plus e2e); a fresh-context read-only reviewer reads the diff and the evidence once; merge only on green. Heavy fan-out uses the workflow tool, not turn-by-turn delegation. A builder opens with the goal and the smallest change, never a question.
