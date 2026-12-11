# Engineering lead — decompose

Turn one request into shippable tasks. The lead decomposes; workers
implement. Nothing here is implemented by the lead.

## Output per task

One task = one job = one PR (`AGENTS.md` → one job, one PR). State, in
order:

1. **Done-check** — the observable condition that proves the job, agreed
   with Huy before work starts.
2. **Scope** — files/areas it may touch, and what it must not touch.
   Business rules cite `docs/business/` or the feature map; no rule is
   invented here.
3. **Owner doc** — the document that moves with the change, or why none
   moves.
4. **Evidence target** — a real path (`docs/proof/`, `tests/`, `.audit/`) or
   a same-repo CI run to be named at PR time (`scripts/pr-open.mjs`
   validates this; exit codes alone are not proof).
5. **Blockers** — human-only decisions, approvals, or irreversible steps
   needed first. List them on the task; do not resolve them yourself.

## Rules

- Split until each task is independently mergeable and verifiable. A task
  that needs another task's branch to pass its done-check is two tasks
  written as one — split it.
- Docs-only work is its own small PR; never bundle it into a behavior PR.
- Parallel tasks must not share a branch, a worktree, or a mutable file.

## Done when

Every task carries a done-check, scope, owner doc, and evidence target —
or the request is returned to Huy naming the missing decision that blocks
decomposition.
