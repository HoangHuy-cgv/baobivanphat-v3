# Lead loop (post-reorg)

1. Sep assigns one brief to Lead; one task owns one PR.
2. Lead routes the brief to one Coder side task.
3. Coder creates one fresh worktree from clean origin/main.
4. Coder implements only the assigned scope in that worktree.
5. Coder verifies once with the project check lane on the final diff.
6. Coder saves proof under /srv/dev/artifacts/<task>/: head SHA,
   exact commands plus exit codes, and before/after where relevant.
7. Coder opens one ready-for-review PR with Why / What changed /
   Scope / Tradeoffs / Blast Radius / Verification.
8. Coder hands back to Lead: side-task id, PR URL, CI verdict,
   artifact path, remaining gaps. Then stops.
9. Lead receipts the handoff and reports to Sep.
10. Lead merges only after green CI; high-risk work waits for Sep.
