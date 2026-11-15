# Label pipeline

A label is an en/vi pair. `docs/business/glossary.md` decides it. Code never holds a Vietnamese label
of its own, and no service sends one.

## What owns what

| Path | Owns |
| :--- | :--- |
| `docs/business/glossary.md` | The pair. Every label row reads `| \`namespace/code\` | Text |` per §0, and §0.1 lists every namespace. |
| `docs/business/label-collisions.tsv` | The few texts two keys may share, each with the reason and the glossary anchor that allows it. |
| `src/labels/glossary.gen.ts` | The generated registry. Committed, never hand-edited, compared byte for byte. |
| `src/labels/index.ts` | The only import surface: `labelFor`, `labelMap`, and the `Namespace` types. |
| `scripts/gen-labels.mjs` | Renders the registry from the glossary. |
| `scripts/check-labels.mjs` | The gate. `scripts/check.mjs` runs it as the `labels` step. |

A view imports the accessor, never the generated file:

```ts
import { labelFor, labelMap } from "../../../labels/index.ts";
```

`labelMap("quotation_state")` returns the namespace object, so a module label file can type it against
its own union and TypeScript proves coverage:

```ts
export const QUOTATION_STATE_LABEL: Record<QuotationState, string> = labelMap("quotation_state");
```

A union member with no glossary row fails `tsc` at that line. That is the coverage check, and it needs
no text scan of the model.

## Add a label

1. Add a row to the glossary section that owns the concept, keyed `namespace/code`.
2. `node scripts/gen-labels.mjs`
3. Call `labelFor(namespace, code)` at the view.
4. `pnpm check`

## Rename a label

1. Add a row to `docs/decisions.tsv`. The glossary says a rename needs one.
2. Edit the label cell.
3. `node scripts/gen-labels.mjs`
4. `pnpm check`. A browser spec that asserts the old text fails until it is updated, which is the
   outside observer that catches a rename nobody approved.

## Why a code carries a namespace

The glossary already gives one word to several concepts. `sales` is a role, a screen, and a work order
origin. `cancel` is a button and nine document states. `none` is a seal and a handle. A bare code can
therefore never be one key, so the key is `namespace/code` and the namespace is the concept, not the
module that renders it.

## What the gate fails on

| Id | Fails when |
| :--- | :--- |
| L0 | a table with a Code and Label header yields no row |
| L1 | a code cell is not `namespace/code` |
| L2 | a namespace has no §0.1 row |
| L3 | one key appears on two rows |
| L4 | a label cell is empty, padded, or interpolated |
| L5 | two keys share a text with no `label-collisions.tsv` row |
| L6 | a collision row names an unknown key or a dead anchor |
| L7 | a collision row is stale |
| L8 | the generated registry is out of date |
| L9 | a guarded literal duplicates a registered text, or recurs unregistered across files |
| L10 | a guarded file uses a banned §16 word |
| L11 | a service, model, or API file holds a Vietnamese string literal |
| L12 | a `shipped` namespace in §0.1 has no call site, or a `planned` one already has one |

Two scopes are narrower than they look. L10 matches a Vietnamese §16 entry anywhere in guarded code, and
an ASCII entry only when a whole string literal is exactly that word, so ordinary identifiers and
English prose do not fire. The English entries still need a reviewer when they name a concept. L11
allows one named exception: the Blowing machine settlement note in
`src/modules/cash/model/blowing-payout.ts` is the accountant's free-text voucher note, which is stored
data rather than a label.

A view may still hold a sentence, a placeholder, or a hint. It may not hold a label. The distinction is
machine-checked by L9, which compares string literals and bare JSX text nodes to registered texts
exactly rather than by substring, so copy that merely mentions a document name stays legal.

## What this does not cover

A brand new concept whose Vietnamese appears in exactly one view and nowhere else. L9 needs a second
file or an existing text to speak up. That gap is listed in `AGENTS.md` §3 rather than trusted.
