---
name: Refusal test batching
description: Split the remaining UNTESTED refusal codes into small batches by line in the ratchet file, one worktree/PR per batch, with real tests and a verified UNTESTED drop. Use when covering refusal codes in bulk without merge conflicts or scope drift.
---

# Refusal test batching

## Procedure

1. Inspect `scripts/check-refusals.mjs`, `docs/BACKLOG.md`, and `AGENTS.md`; run the check script to record the baseline `ok (... error, ... refusal, ... untested)` and the current head. Identify codes waiting for a decision and leave them alone. Use real output; do not guess numbers.
2. For each code, grep where it is produced in the service, view, and component before batching; record whether it will be tested through the service or a user flow. Do not change app code just to make a test reach the code; that changes behavior and can hide a bug.
3. Batch consecutive lines in the UNTESTED list, about 4–7 codes per batch; create a separate worktree from the latest main for each batch. In the ratchet file remove only that batch's lines; keep decision-pending codes and every other line. Line boundaries avoid merge conflicts.
4. Keep at most 3 open PRs; open the next batch only when a slot is free. After a batch merges, update the branch per `AGENTS.md`, then open or rebase the next batch. Rebase after merge to avoid conflicts in the same ratchet file.
5. Write real tests: prefer the service; if a code only appears in a view/component, test the user flow/e2e; if a code is only a label mapped from a wire code and the mapping function is exported, test the mapping directly and add e2e if needed; state in the PR that it tests the mapping. Apply the same evidence standard to codes of the same kind or same mapping; do not push one to BACKLOG only because there is no user path when an equivalent code was accepted.
6. Check test quality: remove the guard or branch and the test must fail. If that is not possible, say so in the PR. A passing test alone does not prove it catches a regression.
7. To simulate a load error, use a 4xx such as 400 or 422, not 500. The shared check treats every 500 as a real server error, so a 500 makes CI fail for the wrong reason.
8. If a code truly cannot be proven, keep it in UNTESTED and add a BACKLOG line with the reason and a direction. Stop and report instead of deciding a behavior change alone.
9. Run the check script and `pnpm check`; confirm UNTESTED drops by exactly the batch size and no other code disappears. Open a PR with a focused diff, enable auto-merge if the process allows, then wait for green CI on the head. Do not merge while a check is red.
10. After merge, fast-forward main, confirm the UNTESTED count again, then start the next batch. Do not open a new batch on an old base.

## Output

- UNTESTED count before and after, the final check output, remaining codes with reasons, merged batches/PRs, and CI state.
- Classify each code: service test, user-flow test, or mapping test; list kept codes and why.
- Do not report completion while a PR is open, CI is not green, or the UNTESTED count does not match.

## Check

- Re-run the check script on the latest head or main; the untested count should equal the baseline minus the removed codes, with only decision-pending codes left.
- Confirm `pnpm check` is green, the PR's scope/evidence checks are green, and the diff only contains the ratchet file and related tests/BACKLOG.
- Read the UNTESTED list again to ensure no code was removed by mistake or missed.
