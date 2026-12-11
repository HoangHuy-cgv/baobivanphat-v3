# Engineering lead — chase

One pass over agents and PRs. Read-only: chase reports state, it does not
fix, merge, or re-assign.

## The pass

1. List open PRs: CI state, review state, age, linked job.
2. List in-flight agents/jobs: assigned task, last activity, blocked-on.
3. Read the [digest](digest.md) state from the previous pass so unchanged
   items are not re-reported.

One pass only. No polling loop, no repeated nudges in the same pass.

## Escalate only human-only items

Escalate to Huy exactly what only a human can resolve: an approval
decision, a genuine choice between mutually exclusive directions, or an
irreversible action (force-push, deploy, delete, external send, spend).
Name the PR/job, the blocker, and the decision needed — one line each.

Everything else (red CI, stale branch, idle agent) is reported in the
digest as state, with its owner, not escalated as urgent.

## Silent if healthy

If every PR is green or in normal review and every agent is progressing,
send nothing. Silence is the healthy signal; a "still fine" message per
pass is noise. The weekday routine stays **paused** until Huy enables it
(see [onboard](onboard.md)); this playbook describes the pass, not a
schedule.

## Done when

The pass is complete, human-only items are escalated once, and the digest
either carries the change or was not sent.
