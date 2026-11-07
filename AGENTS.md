# Workspace Agents Contract

Land a business rule in `docs/business/` before the code that implements it; exempt prototypes and throwaway probes.

Follow [`src/modules/AGENTS.md`](src/modules/AGENTS.md) for architecture and module boundaries.

## 1. Authority and Communication

Take authority and addressing from the workspace `AGENTS.md` §1.

1. **Identifiers English, UI labels Vietnamese**: Name identifiers in English, label UI text in Vietnamese, and keep one code and one label per item.
2. **Reporting to Sếp**: Report completion with business numbers (passed checks, refusal cases verified, screen URL for visual acceptance); never a raw stack trace, low-level jargon, or an unverified claim.

## 2. Clarification Gate

Search `docs/business/`, the code, and `docs/decisions.tsv` before you ask; ask no question the repo already answers.

Ask when a refusal, edge case, or blocked state is missing; a threshold number is missing (days, %, mm, kg, VND); the actor or override holder is unnamed; a word carries two meanings; two files disagree; a doc and the code disagree; or the choice spends money, locks stock, or cannot be undone.

Ask only about business behaviour: who acts, at which moment, what happens to money and stock, and what refusal the user sees; decide schema, libraries, file layout, and API shape yourself.

Batch questions into one turn: 2–4 situation options, not labels, naming where the ambiguity comes from, `(Recommended)` on the option that loses least if wrong.

After the answer, restate the chosen option in one line and build to it; if still ambiguous, ask once more, narrower; never guess a business rule.

While waiting, write no code, migration, or edit that assumes an answer; continue only work the answer cannot touch.

## 3. Baselines and Boundaries

1. **v2 Baseline**: Reuse master catalog data only; never reuse or refactor v2 code.
2. **ERPNext Baseline**: Take the document shape, stock ledger, and job cards from ERPNext; never run, import, or vendor ERPNext code.

## 4. Execution Invariants

1. **Mechanical Enforcement**: Turn a rule broken twice into a mechanical check, not a longer prompt; keep code-shape rules, their ids, and their checks in [`src/modules/AGENTS.md` §3](src/modules/AGENTS.md#3-architectural-rules).
2. **Docs First**: Change the business rule in its owning `docs/business/` file first, then write the code.

## 5. Hard Prohibitions

Take prohibitions from the workspace `AGENTS.md` §5; take the code-level wording from F5 and F2.

## 6. Verification Harness

### 1. Tiers

1. **Tier 1**: Self-verify UI, single-module logic, local fixes, and doc updates that mutate no ledger; spawn no second verifier; prove with exit code `0` and the passing count from the targeted command.
2. **Tier 2**: For anything writing `money/` or `inventory/`, or the last gate before `main`, run the full gate and give one fresh-context, read-only verifier the diff and the evidence once; prove `pnpm check` passes, refusal on invalid input (`Must reject` / 403), and `git diff` shows no test deleted or weakened.

Run `pnpm test:e2e` as its own gate before every merge; never optional. The CI `browser` job is that gate.

Make the verifier a reader, not a second builder: let it re-run nothing and own no check.

Replace any step only a human can perform with a command.

### 2. Proof Definition

Count as valid: exit code `0` from the mechanical check, a DB state change with the exact row id and before/after balances, or an explicit refusal (HTTP 400/403) with the spec's error message.

Disqualify: an agent's verbal claim, compiling without running (a TypeScript pass is not logic proof), or a screen rendering without the underlying mutation tested.

## 7. Track isolation

1. **One track, one worktree, one branch**: Work only in the track's own worktree from `scripts/track-new.ps1 -Track <slug>` (branch `track/<slug>`, directory `../<repo>-<slug>`), and tear it down with `scripts/track-rm.ps1 -Track <slug>`; never edit another track's worktree or commit from the wrong directory.
2. **One commit, one track**: Hold one track's files in every commit; stage explicit paths (`git add -- <path>...`); never run `git add -A`, `git add .`, `git add -u`, or `git commit -a`.

## 8. Lauren Three-Step

1. **Docs first**: Land Sếp's rulings in their `docs/business/` file and a `docs/decisions.tsv` row before any order.
2. **Thin order**: Write five one-sentence slots (goal, done check, proof, known, constraints) that point at files, paste no context, and state no how.
3. **Independent verify, then merge**: Self-verify the gate plus e2e; give one fresh-context read-only reviewer the diff and the evidence once; merge only on green; fan out heavy work through the workflow tool, not turn-by-turn delegation; open with the goal and the smallest change, never a question.
