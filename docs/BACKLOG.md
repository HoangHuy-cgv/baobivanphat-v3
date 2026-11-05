# Backlog

Open work only. Done work lives in git. Section 2 holds every question still waiting on the operator.

## 1. Agent work (no operator answer)

| # | Item | Why it is here |
| :--- | :--- | :--- |
| B7 | Repair the four red catalog browser specs | Seven of eleven specs pass. `material-master` and the `partner-authority` reverse two-step went green once the save button, the edit form, and the BOM panel were resolved through the page instead of the row, and once every create helper opened its own drawer. What is left: `partner-master` reaches the accountant step and gets 403, because the accountant adds the supplier role to a partner that already holds customer and `partnerPayload` sends every ticked role, so the server demands the actor's action for the customer role too — that contradicts the wording of `v3-partner-create-needs-every-role` ("a save that adds a role still needs that role's action") and is an operator decision, not a test fix. `product-bom` times out waiting for the material POST. `product-master` still compares `product-row` counts, which pagination bounds to the page size; those assertions need a search by name instead. |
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
