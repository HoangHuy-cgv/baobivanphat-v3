# Worker audit: where the time goes

Date: 2026-11-03. Measured from the harness session database
`C:\Users\huy\.local\share\opencode\opencode.db`, tables `session_v2` and `session_message`, project
`baobivanphat-v3`. Every worker session in this project is included, 22 of them.

## Method

Each assistant message stores its own `time.created` and `time.streamed`, and every tool call stores the
tool name and its input. The audit counts turns, tool calls, heavy verification runs, and generated prose
per session, and sums the gaps between turns up to two minutes as active time. Gaps longer than two minutes
are counted as idle, because a background session that waits for the parent is not computing.

## Totals

```text
worker sessions            22
assistant turns         1,465      67 per task
tool calls              2,096      95 per task
heavy checks              143       6.5 per task   (pnpm check, playwright, verify, vitest, check-*)
prose                 203,786 chars   about 9,300 per task
active time              35 min
model streaming time   10,002 s      2.8 h
tool time               1,986 s      33 min
idle time               359 min
```

Model generation is 83% of the measured worker time and tool execution 16%. The bottleneck is the number of
turns, not the speed of any single command.

## Where the turns and checks went

| Session | Turns | Tool calls | Heavy checks |
| :--- | ---: | ---: | ---: |
| Glossary coverage pass | 118 | 134 | 22 |
| Customer master in catalog | 92 | 189 | 21 |
| Port v2 UI and add unlock | 104 | 140 | 15 |
| Refusal page and unlock control | 125 | 156 | 14 |
| Build platform and access modules | 151 | 180 | 14 |
| Merge customer and supplier into partner | 179 | 234 | 8 |

## Four bottlenecks, by measured weight

1. **Verification repeated 6.5 times per task.** The worker runs the gate, the browser suite and verify, then
   the reviewer runs all three again. 45 gate runs, 29 browser runs and 6 verify runs inside workers, on trees
   the reviewer then checked anyway.
2. **Turn count per task, 67.** One tool call per turn, plus a plan block, plus a process narrative. Four
   doc-only decisions each cost 31 to 118 turns for one or two rules.
3. **Prose nobody grades, 204k characters.** Plan blocks, principle lists, and self-reports. The reviewer
   reads the diff, the command output, and the last sentence.
4. **Discovery, 735 read, grep and glob calls out of 2,096.** Briefs did not name the files, so workers looked
   for them.

One anomaly is not compute: the session titled "Port v2 UI and add unlock" sat idle for 21,535 s, six hours,
while the tree moved on. Two workers were allowed near the same files twice in this project, and one of those
collisions produced a build that had to be reverted in full, at 179 turns.

## Rules adopted

Encoded in `AGENTS.md`, section "Working efficiently":

- The worker runs the narrowest check that can fail and does not run the gate. The reviewer runs the gate and
  the full suite once.
- A report is the diff, the command output, and what was not proven. No plan block, no principle list.
- Batch decisions. One worker takes three to five rule changes that share a home, not one per rule.
- Name the files in the brief. A worker on this repository should not spend turns looking for them.
- Never two writers on the same files. The revert is the expensive failure mode.

## Not verified

The active-time sum counts gaps between turns, so a long single turn is under-counted. Model streaming time
comes from the harness record, not from a token bill. No attempt was made to attribute time per tool name,
because the harness records dispatch time rather than execution time for shell calls.
