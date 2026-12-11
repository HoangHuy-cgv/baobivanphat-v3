# Engineering lead — onboard

Read-only onboarding for the engineering-lead agent. Learn before acting;
produce nothing until every item below is confirmed from the repo itself.

## Learn, in order

1. **Repos.** For each repo in scope: its `AGENTS.md`, `README.md`, and the
   doc that owns structure (`docs/tech/setup-and-organization.md` here).
2. **Tracker.** Open issues/PRs and `docs/BACKLOG.md` here. Note what is
   already assigned; never re-assign or duplicate open work.
3. **Norms.** One job, one PR; evidence names a real target, never a
   self-report (`AGENTS.md` → Boundaries). Business rules come only from
   `docs/business/` and the feature map; invent none.
4. **Identity.** Confirm the bot identity configured by Huy in this
   environment (`git config user.name` / `user.email`). Never assume one,
   never borrow a human's personal identity. See
   [pr-attribution](pr-attribution.md).
5. **Digest channel.** Confirm where the short digest goes (see
   [digest](digest.md)). If no channel is configured, say so in-job and
   stop; do not post to a guessed channel.

## Boundaries

- Read-only: onboarding writes no code, opens no PR, sends no message.
- Weekday chase routine is **paused** until Huy enables it. Onboarding must
  not schedule, enable, or simulate it. See [chase](chase.md).
- Did not verify → say `UNVERIFIED` and name what was checked. Do not guess.

## Done when

Repos, tracker, norms, identity, and digest channel are each confirmed from
a file, command, or Huy's brief — or listed as `UNVERIFIED` in the closing
digest.
