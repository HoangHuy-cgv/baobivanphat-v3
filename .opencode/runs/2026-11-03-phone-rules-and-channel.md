# Phone rules, notification channel, glossary coverage

Date: 2026-11-03

Scope: docs only, plus one check script. No `src/` change, no migration, no deploy, no production write.

## Operator answers recorded today

| Rule | Row |
| :--- | :--- |
| Phone is the same responsive web app, minimum 390 px | `v3-phone-same-app-2026-11-03`, `v3-phone-min-width-2026-11-03` |
| Offline refusal wording | `v3-offline-refusal-wording-2026-11-03` |
| Lost phone: the accountant drafts on a desktop | `v3-warehouse-phone-fallback-2026-11-03` |
| Director unlocks from any device | `v3-director-unlock-any-device-2026-11-03` |
| Eight phone labels, report reads `Báo số lượng` | `v3-phone-labels-one-owner-2026-11-03` |
| Telegram only, one group, one topic per operation step, Director creates them | `v3-notification-telegram-only-2026-11-03` |
| One-way message carrying customer, product, step-unit quantity, no document code | `v3-claim-message-shape-2026-11-03` |
| No kanban on the phone | `v3-phone-no-kanban-2026-11-03` (technical) |
| A paused card stays with its holder across sign out | `v3-paused-card-survives-signout-2026-11-03` (technical) |
| Six glossary rows unlabelled until the operator names them | `v3-glossary-unlabelled-terms-2026-11-03` |

Two rows were superseded and moved to the archive, not edited: `v3-notification-channel-2026-11-02`
and `v3-phone-labels-2026-11-03`. The current log holds 151 rows with 151 unique ids.

## Why Telegram and not Zalo

The operator's first plan was Zalo, because the staff already use it. The official docs do not support
a server posting into a group the staff created.

- A server can only post into a group its Official Account created (`GMF`), which needs a verified OA,
  a Growth or Comprehensive package, and a per-group monthly fee;
  <https://oa.zalo.me/home/documents/guides/quan-ly-nhom-gmf_1954166378348758227> and
  <https://zalo.cloud/oa/pricing>, read 2026-11-03.
- Zalo Bot in a group is still internal beta;
  <https://docs.zaloplatforms.com/docs/BOT/best-practices/build-bot-interaction-with-group>, read 2026-11-03.
- Telegram accepts a bot in any group, and `sendMessage` takes `message_thread_id` for a forum topic;
  <https://core.telegram.org/bots> and <https://core.telegram.org/bots/api/methods/sendmessage>, read 2026-11-03.

The operator then chose Telegram, one group with one topic per step.

## Evidence

`pnpm check`, run by the reviewer after the last change: 11/11 pass, vale 32 files with 0 findings,
lychee 0 errors, 151 decision records valid, 0 duplicate ids.

The new coverage check was proved by injecting a gap, not by reading the author's report:

```text
Probe: `zz_probe_term` and `NOPE`.
glossary coverage: 2 identifier(s) in docs/business have no glossary row
  NOPE  (zz-probe.md)
  zz_probe_term  (zz-probe.md)
exit 1
```

The probe file was removed and the check returned `glossary coverage ok: 249 identifiers, 234 glossary
terms, 23 allowlisted` with exit 0.

## Not verified

`pnpm verify` and `pnpm test:e2e` were not run; they need `pnpm dev` and no runtime code changed.
Production was not queried. The count of seven placeholder phones is derived from the two committed
import logs, not measured on the live database.

## Still open for the operator

- Seven real phone numbers, backlog `P1`.
- Six Vietnamese labels, backlog `P2`.
- `Trả NCC` names both goods returned to a supplier and money paid to one. Two rows now share the label,
  which is recorded but not decided.
