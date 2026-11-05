# Backlog

Open work only. Done work lives in git. No business question is open.

## 1. Agent work (no operator answer)

| # | Item | Why it is here |
| :--- | :--- | :--- |
| B7 | Repair the four red catalog browser specs | `pnpm test:e2e` runs 11 specs; 7 pass and 4 fail. `partner-authority` (first test) and `partner-master` time out at 30 s, `product-bom` at 240 s, and `product-master` fails a `product-row` count. Two specs went green when the save button and the edit form were resolved through the page instead of the row, and when every create helper opened its own drawer. What is left: audit each remaining step for a locator still scoped to the row, and replace row-count assertions that assume one page with a search by code. The drawer UI removed the inline row form these specs were written against. |
| B8 | Remove the `useEffect` in `CatalogPage.tsx` | `src/modules/AGENTS.md` F1 forbids it, and `check-boundaries` does not catch it, so the gate stays green while the rule is broken. The effect closes a create drawer when `actionData` reports success. The replacement is a per-drawer token sent with the form and echoed by the action, so the drawer's open state is derived instead of synchronised. Held until B7 is green, because the create flows have no other proof. |

## 2. Needs the operator

| # | Item | Why it is here |
| :--- | :--- | :--- |
| B5 | Run the v2 data migration | The map is written: [v2-to-v3.md](migration/v2-to-v3.md) and `v2-columns.tsv`. Running it needs read access to the v2 database. The mapping script must be rewritten against the partner shape first, because the customer and supplier masters became one `partner` record |
| B6 | Short delivery on a sales order: decide D1–D3 | [delivery-split.md](designs/delivery-split.md) §4. Six of the ten review findings are already answered by `flow.md`; three business decisions block the refusal register |

## 3. Phase 2, decide before money and inventory land

| # | Item | Blocking question |
| :--- | :--- | :--- |
| M1 | Blowing machine as an accounting unit | Decided, rules codified in [unit.md](business/unit.md). Remaining work: build the `unit` column into `money` and `inventory` migrations, and build month-end settlement. |
