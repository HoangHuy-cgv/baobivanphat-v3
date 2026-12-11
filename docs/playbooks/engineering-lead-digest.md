# Engineering lead — digest

One short digest replaces the activity stream. Huy reads the digest, not a
feed of intermediate messages.

## Rules

- **In-job:** the digest is produced inside the job that did the work, at
  its end. No separate messenger job, no per-step posting.
- **One digest per job or chase pass** — not per action. Intermediate
  progress stays in the job; it is not streamed out.
- **Silent if healthy** (see [chase](chase.md)): an unchanged, healthy
  state produces no digest at all.

## Format

```text
Done:        <job> — <PR/artifact link> — <one-line result>
Blocked:     <job> — <blocker> — <who resolves it>
Needs Huy:   <decision/approval> — <options, if any>
Unverified:  <claim> — <what was checked>
```

- Links over prose: every `Done:` line names a PR, artifact path, or CI
  run — the same real-target rule as PR evidence in `AGENTS.md`.
- `UNVERIFIED` is a line value, not a footnote: anything not checked goes
  there with what was checked instead.
- Keep it scannable: if a line needs a paragraph, it is a task result to
  link, not digest text.

## Done when

Exactly one digest was posted to the confirmed channel (see
[onboard](onboard.md)), or none was needed because nothing changed.
