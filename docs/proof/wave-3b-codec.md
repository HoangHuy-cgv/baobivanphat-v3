# Wave 3B proof — unified runtime input-validation codec

## Goal

One small shared runtime codec for HTTP write-input parsing (`src/modules/platform/model/codec.ts`,
zero dependencies), adopted on the money and sales write boundaries, mapping
failures to existing glossary refusal codes with no change to valid payloads,
codes, or HTTP statuses.

## Design

Three composable primitives, caller-supplied `CodecFail` so each boundary keeps
its own existing `MoneyError`/`SalesError` code:

- `asRecord` — plain JSON object only (rejects arrays, null, primitives)
- `asArray` — real JSON array only
- `asInteger` — whole numbers; trims and coerces numeric strings, rejects
  booleans, `NaN`, `Infinity`, overflow literals

Transport shape keeps using the existing strict `readBody` (`invalid_body`
for malformed JSON and non-object bodies). Pure domain models stay barrel-free
per the Dune rule; the codec serves the service layer.

## Migrated boundaries (body gate `readJsonRecord` + null-guard → `readBody`)

Money: create receipt/payment voucher, update draft voucher, allocate voucher,
create transfer, create/update film sale, create film purchase, create blowing
payout, create refund, set opening balance, close blowing month.
Sales: create order, create/update/price quotation, create/update tool charge.
Service parsers now on the codec: opening balance, film/supplier allocation
amounts, tool amount, order line record, order lines list.
Empty-body-tolerant endpoints (cancel, unlink, convert, toggles, order update)
are untouched by design.

## Input → before → after (measured by the new boundary tests)

| Input                                                   | Before                                           | After                         |
| ------------------------------------------------------- | ------------------------------------------------ | ----------------------------- |
| malformed JSON body                                     | misleading domain code (e.g. `invalid_customer`) | `invalid_body`, 400           |
| array body `[]`                                         | spread to `{}` or domain code                    | `invalid_body`, 400           |
| `{}` order create                                       | `invalid_customer`                               | `invalid_customer` (pinned)   |
| `lines: "x"` order create                               | `empty_order` via silent `[]`                    | `empty_order`, explicit shape |
| `quantity: "Infinity" / 1e400 / -5 / 0`                 | `invalid_quantity`                               | `invalid_quantity`            |
| `unitPrice: "abc"`                                      | `invalid_unit_price`                             | `invalid_unit_price`          |
| `amount: 1e400 / -5 / 0 / 12.5 / "abc" / true` transfer | `invalid_voucher_amount`                         | `invalid_voucher_amount`      |
| `amount: -1 / 1.5 / "abc"` opening balance              | `invalid_opening_balance`                        | `invalid_opening_balance`     |

## Local verification (measured 2026-12-08)

- `node scripts/check.mjs` — TOTAL pass (format, comments, architecture,
  labels, refusal codes, features, binding types, typecheck, lint, knip,
  build, full unit suite).
- New tests: `src/modules/platform/model/codec.test.ts`,
  `src/modules/money/service/codec-boundary.test.ts`,
  `src/modules/sales/service/codec-boundary.test.ts`.
- Pre-existing money/sales/cash/supply suites pass unchanged (valid payloads
  unaffected).
