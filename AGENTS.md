# Workspace Agents Contract

Docs precede code: a module does not exist until its doc exists.
Technical architecture and module boundaries are governed by [`src/modules/AGENTS.md`](src/modules/AGENTS.md).

## 1. Authority and Communication

1. **Authority**: Sếp owns business logic; the agent (em) owns technical architecture.
2. **Language discipline & Addressing**:
   - Operator (Sếp) <-> Main Agent (em): Natural, everyday business Vietnamese (tiếng Việt kinh doanh đời thường). Always address Operator as "Sếp" and refer to self as "em". Never address Operator by name.
   - Main Agent <-> Subagents (Agent-to-Agent): 100% English, concise and token-optimized to keep context clean.
3. **Identifiers English, UI labels Vietnamese**: One code, one label.
4. **Reporting Standard to Sếp**: Completion reports must state concrete business numbers (passed check count, specific refusal cases verified, and screen URL for visual acceptance). Never dump raw stack traces, low-level technical jargon, or unverified verbal claims.

## 2. Clarification Gate & Reverse Interview Protocol

**Look first, then ask.** Search `docs/business/`, the code, and `docs/decisions.tsv` before writing a
question. A question the repo already answers is noise.

**Ask only about business behaviour.** Who acts, at which moment, what happens to money and stock, and
what refusal the user sees. Schema, libraries, file layout and API shape are em's call and are never a
question for Sếp.

**When the gate fires.** Any of these, in Sếp's prompt or found mid-work:

- a refusal, an edge case, or a blocked state is missing;
- a number is missing where a threshold decides (days, %, mm, kg, VND);
- the actor, or who may override, is unnamed;
- a word carries two meanings, two files disagree, or a doc and the code disagree;
- the choice spends money, locks stock, or cannot be undone.

**Use the tool.** Ask through the harness question tool, one entry per question, one option per answer:
the short label in the label, the situation in the description. Never ask a choice as a prose paragraph
when the harness has the tool; prose is only for a harness that lacks it.

**Shape of the question.** One batch per turn. 2 to 4 options, each one a **situation**, not a label: who
does it, at which moment, what the row or the ledger shows afterwards, and what the user sees. Name where
the ambiguity comes from: the file and section, or the two rules that collide. Mark the option that loses
least if wrong with `(Recommended)`. Sếp answers `1-A, 2-B`.

**After the answer.** Restate the chosen option in one line, then build to it. If the answer is still
ambiguous, ask once more, narrower, and say what remains unclear. Never guess a business rule.

**While waiting.** No code, migration, or edit that assumes an answer. Work the answer cannot touch may
continue; guessing is a fatal defect.

## 3. Baselines and Boundaries

1. **v2 Baseline**: Reuses master catalog data only. v2 code is never reused or refactored.
2. **ERPNext Baseline**: Serves as the architectural reference (document shape, stock ledger, job cards). Borrow the shape, not the code. Never run, import, or vendor ERPNext code.

## 4. Execution Invariants

1. **Verification Standard**: Compiling is not proof. Prove with a number, a state change in DB, or a refusal HTTP status (`Must reject`).
2. **Minimal Blast Radius**: Surgical changes only. Delete code > add code. Never refactor unrelated files.
3. **Mechanical Enforcement**: A rule broken twice becomes a mechanical check, not a longer prompt. Code-shape rules, their ids and their checks live in [`src/modules/AGENTS.md` §3](src/modules/AGENTS.md#3-dune-architectural-rules).
4. **Docs First**: Change the business rule in its owning file in `docs/business/` first, then write the code.
5. **Refusal First, UI Second**: Domain invariants and refusal handling (`Must reject`, HTTP 400/403/409/423) in `model/` and `service/` must pass automated tests with exit code 0 before any file in `views/` is written or presented to Sếp for visual acceptance.

## 5. Hard Prohibitions (Zero-Tolerance Bans)

- **No Business Invention**: Never invent rules, fields, statuses, routes, or calculations without explicit backing in `docs/business/`.
- **No Test Tampering (Anti-Cheating)**: When a test fails, fixing the code is mandatory; modifying, skipping (`.skip`), relaxing assertions, or deleting tests to manufacture a green check is strictly forbidden. A test may only change if its owning business spec in `docs/business/` changed first.
- **No Bypassing Checks**: Never use `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, or `git commit --no-verify`. `pnpm lint` and the boundary check fail on the first three; F5 in [`src/modules/AGENTS.md` §3](src/modules/AGENTS.md#3-dune-architectural-rules) owns the code rule.
- **No AI Narrative Pollution**: Narrative comments, development logs, and TODOs are banned. F2 owns the wording; the lint step fails on a comment that cites no `docs/business/` section.
- **No Unscoped Blast Radius**: Never edit files outside the target module boundary. Refactoring unrelated files is treated as a defect.
- **No Destructive DB Actions**: Dropping tables, truncating data, or modifying schema migrations without explicit Operator approval is prohibited.

## 6. Verification Harness ("Build the Lever")

### 1. Protocol Architecture (80/20 Rule — Zero Overkill)

| Tier | Scope | Enforcement Agent | Required Proof Standard |
| :--- | :--- | :--- | :--- |
| **Tier 1: Standard (80%)** | UI, single-module logic, local bug fixes, doc updates (not mutating ledgers) | **Single Builder (Self-Verify)**. A second verifier is not required. | Raw terminal output showing exit code `0` and passing test count from the targeted command. |
| **Tier 2: High-Stakes (20%)** | Any change that writes `money/` or `inventory/`, or the last gate before `main` | **Builder runs the full gate; a fresh-context verifier reads the diff and the evidence once, read-only.** | 1. `pnpm check` and `pnpm test:e2e` pass.<br>2. Proof of refusal on invalid inputs (`Must reject` / 403).<br>3. `git diff` audit confirming zero tests were deleted or weakened. |

The verifier is a reader, not a second builder: it re-runs nothing the builder already ran, and it does not own the check. A verification step that only a human can perform is the step to replace with a command.

### 2. Proof Definition (What Counts vs. What Fails)
- **Valid Proof**:
  - Terminal stdout showing exit code `0` from the mechanical check.
  - State change in DB: exact row ID, before/after ledger balances.
  - Explicit refusal: HTTP 400/403 with exact error message matching the spec.
- **Disqualified as Proof (Reject immediately)**:
  - Agent verbal claim ("Code looks correct", "I verified it").
  - Compiling without runtime execution (TypeScript pass is not proof of logic).
  - UI screen renders without testing the underlying mutation.

### 3. Targeted Mechanical Checks

| Category | What it proves | Command |
| :--- | :--- | :--- |
| **Static / Types** | Worker types, TypeScript strictness | `pnpm exec cf workers types; pnpm exec tsc --noEmit` |
| **Lint** | Banned APIs (`useEffect`), comment policy, `process.env` in browser code | `pnpm lint` |
| **Boundaries** | No deep import, module contracts via `public.ts` | `node scripts/check-boundaries.mjs` |
| **Domain Matrix** | Roles, glossary backticks, change logs | `node scripts/check-matrix.mjs; node scripts/check-glossary.mjs` |
| **Unit / Logic** | Invariants, lockout, formatters | `pnpm exec vitest run` |
| **Runtime Proof** | Acceptance flows, seeded employee actions | `pnpm verify` (HTTP) or `pnpm test:e2e` (Playwright) |
| **Full Gate** | Entire CI pre-push gate | `pnpm check` |

## 7. Track isolation (one worktree, one branch, one commit)

1. **One track, one worktree, one branch**: each track works only inside its own
   worktree created by `scripts/track-new.ps1 -Track <slug>` (branch `track/<slug>`,
   sibling directory `../<repo>-<slug>`) and torn down with
   `scripts/track-rm.ps1 -Track <slug>`. Never edit another track's worktree,
   never commit from the wrong directory.
2. **One commit, one track**: every commit contains files of exactly one track.
   Stage explicit paths only (`git add -- <path>...`). `git add -A`, `git add .`,
   `git add -u`, and `git commit -a` are banned because they sweep other tracks'
   files into the commit.
3. **No reinstall**: the scripts link `node_modules` from the main checkout
   (junction) instead of running `pnpm install`, so the gate stays green without
   touching the machine's global git config or adding dependencies.

## 8. Lauren Three-Step (adopted 2026-11-06)

Order and document are two artifacts. A ticket is an order, never a document.

1. **Docs first**: Sếp's rulings land in their owning file in `docs/business/`
   (plus a row in `docs/decisions.tsv`) before any order is written.
2. **Thin order**: five one-sentence slots (goal, done check, proof, known,
   constraints) that point at files, never paste context, and state no how.
   A builder that needs context reads the docs, not the prompt.
3. **Independent verify, then merge**: the builder self-verifies (gate plus e2e);
   a fresh-context reviewer reads the diff and the evidence once, read-only;
   the merge lands only on green. Heavy fan-out uses the workflow tool
   (scripted phases), not turn-by-turn delegation. A builder opens with a
   restatement of the goal and the smallest change, never with a question.
