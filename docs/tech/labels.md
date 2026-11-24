# Labels

A label is an en/vi pair. `docs/business/glossary.md` decides it, in plain prose for a
reader. The UI text itself is plain TypeScript in `src/labels/`.

## What owns what

| Path | Owns |
| :--- | :--- |
| `docs/business/glossary.md` | The business vocabulary: what each concept means and the text it prints. A human reference, not parsed. |
| `src/labels/labels.ts` | The registry. Plain TypeScript, edited by hand. |
| `src/labels/index.ts` | The only import surface: `labelFor`, `labelMap`, and their types. |
| `docs/decisions.tsv` | The reason a label was renamed. |

A view imports the accessor, never the registry:

```ts
import { labelFor, labelMap } from "../../../labels/index.ts";
```

`labelMap("quotation_state")` returns the namespace object, so a module label file can
type it against its own union and TypeScript proves coverage:

```ts
export const QUOTATION_STATE_LABEL: Record<QuotationState, string> = labelMap("quotation_state");
```

A union member with no row fails `tsc` at that line. That is the coverage check.

## Add a label

1. Add the word to the glossary section that owns the concept.
2. Add `namespace/code` to the matching table in `src/labels/labels.ts`.
3. Call `labelFor(namespace, code)` at the view.
4. `pnpm check`.

## Rename a label

1. Add a row to `docs/decisions.tsv`. The glossary says a rename needs one.
2. Edit the text in `src/labels/labels.ts` and the glossary row.
3. `pnpm check`. A browser spec that asserts the old text fails until it is updated,
   which is the outside observer that catches a rename nobody approved.

Nothing generates this file, so there is nothing to regenerate and no diff to compare.
