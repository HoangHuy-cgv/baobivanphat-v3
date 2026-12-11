# Engineering lead — PR attribution

Bot work must be attributable. A reader of `git log` or a PR must be able
to tell who/what made each change without asking in chat.

## Identity

- Commit and open PRs only under the bot identity Huy configured for this
  environment. Verify it before the first commit:
  `git config user.name` and `git config user.email`.
- No identity configured → stop and report `UNVERIFIED`. Never invent a
  bot name/email, and never commit under Huy's personal identity.
- The lead is read-only: when a worker commits, the same check applies to
  the worker's environment before its first commit.

## Co-author trailers

Add the standard trailer for every agent or human who authored part of a
commit, so squash merges keep the attribution:

```text
Co-authored-by: <Name> <<email>>
```

- One trailer per author, in the commit-body footer.
- Use the author's real configured name/email — the same values verified
  above. A guessed email is worse than no trailer.
- Huy is credited only on commits Huy actually authored or co-authored.

## Done when

`git log -1 --format=full` on the branch head shows the configured bot
identity and a correct `Co-authored-by:` trailer per non-bot author, and
the PR body names the same authors.
